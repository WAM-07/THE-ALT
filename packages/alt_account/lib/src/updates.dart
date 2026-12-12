import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:crypto/crypto.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';
import 'package:http/http.dart' as http;
import 'package:path_provider/path_provider.dart';

import 'client.dart';
import 'models.dart';
import 'inbox.dart';

/// A build of an ALT app published on ALT Core (`deploy/beta/publish-apks.sh`).
class AltRelease {
  const AltRelease({required this.build, required this.version, required this.sha256, required this.size, this.notes});

  factory AltRelease.fromJson(Map<String, dynamic> j) => AltRelease(
        build: (j['build'] as num).toInt(),
        version: j['version'] as String,
        sha256: j['sha256'] as String,
        size: (j['size'] as num).toInt(),
        notes: j['notes'] as String?,
      );

  final int build;
  final String version;
  final String sha256;
  final int size;
  final String? notes;
}

enum AltUpdatePhase { none, available, downloading, paused, ready, failed }

class AltUpdateState {
  const AltUpdateState(this.phase, {this.release, this.received = 0, this.message, this.hidden = false});
  static const none = AltUpdateState(AltUpdatePhase.none);

  final AltUpdatePhase phase;
  final AltRelease? release;

  /// Bytes downloaded so far (kept while paused).
  final int received;

  /// Why it failed, or what the person has to do (allow installing updates).
  final String? message;

  /// Closed from the top of the screen: it waits in the notifications instead (owner, 2026-12-12).
  final bool hidden;

  int get total => release?.size ?? 0;

  /// 0 to 1.
  double get progress => total > 0 ? (received / total).clamp(0, 1).toDouble() : 0;

  /// "13.2 / 60.4 MB".
  String get sizes => '${_mb(received)} / ${_mb(total)} MB';

  static String _mb(int bytes) => (bytes / (1024 * 1024)).toStringAsFixed(1);

  AltUpdateState copyWith({AltUpdatePhase? phase, int? received, String? message, bool? hidden}) =>
      AltUpdateState(phase ?? this.phase, release: release, received: received ?? this.received, message: message, hidden: hidden ?? this.hidden);
}

/// The in-app updater for ALTER and ALTERA on Android (owner, 2026-12-05): the team installs the apps by hand, so
/// a new build is published on ALT Core instead of sent around. The app asks Core for the newest build; if it is
/// newer than this one, [AltUpdateBanner] offers it; it downloads with the person's ALT token, is checked against
/// its SHA-256, and goes to Android's installer, which asks the person and installs it only if it is signed with
/// the same key as the app (so a wrong file can never replace the app).
///
/// The download shows how much has arrived ("13.2 / 60.4 MB") and can be paused; it resumes where it stopped.
/// Closing the offer at the top moves it to the notifications ([AltInboxScreen] shows it there, and [inbox]'s
/// badge counts it) instead of losing it (owner, 2026-12-12).
///
/// [build] is this app's build number (`--dart-define=ALT_BUILD`, set by `deploy/beta/build-apks.ps1`); 0 means a
/// development build, which never updates itself.
///
/// With [app] it fetches the other ALT app instead (owner, 2026-12-12: ALTER offers ALTERA in the app, and ALTERA
/// offers ALTER), with [build] 0: any published build is offered, and Android installs it as a new app.
class AltUpdater {
  AltUpdater(this.client, {required this.build, this.inbox, http.Client? httpClient, Future<Directory> Function()? downloads, AltPlatform? app})
      : _http = httpClient ?? http.Client(),
        _downloads = downloads,
        _target = app {
    state.addListener(() => inbox?.waiting.value = waitingInInbox ? 1 : 0);
  }

  final AltAccountClient client;
  final int build;

  /// Where a closed offer waits (its bell counts it).
  final AltInbox? inbox;
  final http.Client _http;
  final Future<Directory> Function()? _downloads;

  /// The other ALT app this one installs, or null for this app's own updates.
  final AltPlatform? _target;

  final ValueNotifier<AltUpdateState> state = ValueNotifier<AltUpdateState>(AltUpdateState.none);

  /// An offer closed at the top of the screen: it is in the notifications now.
  bool get waitingInInbox => state.value.hidden && state.value.phase != AltUpdatePhase.none;

  static const _channel = MethodChannel('alt/updates');
  static const _every = Duration(minutes: 15);

  DateTime? _checkedAt;
  int? _hiddenBuild;
  bool _started = false;
  StreamSubscription<List<int>>? _transfer;
  Completer<bool>? _finished;
  // ignore: unused_field
  AppLifecycleListener? _lifecycle;

  String get _app => (_target ?? client.platform).name;

  /// Only release builds on Android update themselves; any build on Android can fetch the other app.
  bool get supported => !kIsWeb && defaultTargetPlatform == TargetPlatform.android && (build > 0 || _target != null);

  /// Checks now, after sign-in and whenever the app comes back to the screen (at most every 15 minutes).
  void start() {
    if (_started || !supported) return;
    _started = true;
    client.currentUser.addListener(() => unawaited(check()));
    _lifecycle = AppLifecycleListener(onResume: () => unawaited(check()));
    unawaited(_cleanUp());
    unawaited(check());
  }

  /// Asks ALT Core for the newest build. Quiet on errors: an update check never gets in the way.
  Future<void> check({bool force = false}) async {
    if (!supported || !client.isSignedIn) return;
    final phase = state.value.phase;
    if (phase == AltUpdatePhase.downloading || phase == AltUpdatePhase.paused || phase == AltUpdatePhase.ready) return;
    final now = DateTime.now();
    if (!force && _checkedAt != null && now.difference(_checkedAt!) < _every) return;
    _checkedAt = now;
    try {
      final res = await client.authorizedSend('GET', Uri.parse('${client.coreUrl}/apps/$_app/release'));
      if (res.statusCode != 200) return;
      final raw = (jsonDecode(res.body) as Map<String, dynamic>)['release'];
      if (raw == null) return;
      final release = AltRelease.fromJson(raw as Map<String, dynamic>);
      if (release.build <= build) return;
      // Closed at the top for this build: it stays in the notifications (also after the app restarts).
      final hidden = release.build == _hiddenBuild || await _hiddenOnDisk(release);
      // Downloaded earlier (e.g. Android restarted the app after the person allowed installing updates), or part of it.
      final file = await _file(release);
      final part = File('${file.path}.part');
      if (await file.exists() && await _hashOf(file) == release.sha256) {
        state.value = AltUpdateState(AltUpdatePhase.ready, release: release, received: release.size, hidden: hidden);
      } else if (await part.exists() && await part.length() < release.size) {
        state.value = AltUpdateState(AltUpdatePhase.paused, release: release, received: await part.length(), hidden: hidden);
      } else {
        state.value = AltUpdateState(AltUpdatePhase.available, release: release, hidden: hidden);
      }
    } catch (e) {
      debugPrint('update check failed: $e');
    }
  }

  /// Closes the offer at the top of the screen; it waits in the notifications, and a download carries on.
  void hide() {
    final s = state.value;
    if (s.phase == AltUpdatePhase.none) return;
    _hiddenBuild = s.release?.build;
    state.value = s.copyWith(hidden: true, message: s.message);
    unawaited(_rememberHidden(s.release));
  }

  /// The old name of [hide].
  void dismiss() => hide();

  /// Downloads the offered build (or the rest of it, after a pause), checks it, then offers to install it.
  Future<void> download() async {
    final release = state.value.release;
    final phase = state.value.phase;
    if (release == null || phase == AltUpdatePhase.downloading || phase == AltUpdatePhase.ready) return;
    final file = await _file(release);
    final part = File('${file.path}.part');
    var got = await part.exists() ? await part.length() : 0;
    if (got >= release.size) {
      await part.delete();
      got = 0;
    }
    state.value = state.value.copyWith(phase: AltUpdatePhase.downloading, received: got);
    IOSink? sink;
    try {
      await part.parent.create(recursive: true);
      var res = await _get(await client.accessToken(), from: got);
      if (res.statusCode == 401 && await client.refresh()) res = await _get(await client.accessToken(), from: got);
      // 206: the rest of the file. 200: the whole file (a server that cannot resume): start again.
      if (res.statusCode == 200) got = 0;
      if (res.statusCode != 200 && res.statusCode != 206) throw HttpException('the server answered ${res.statusCode}');

      final digest = _DigestSink();
      final hasher = sha256.startChunkedConversion(digest);
      if (got > 0) {
        await for (final chunk in part.openRead()) {
          hasher.add(chunk);
        }
      }
      sink = part.openWrite(mode: got > 0 ? FileMode.append : FileMode.write);
      var shown = got;
      final finished = _finished = Completer<bool>();
      _transfer = res.stream.listen(
        (chunk) {
          sink!.add(chunk);
          hasher.add(chunk);
          got += chunk.length;
          // About every 1%, and at the end.
          if (got - shown >= release.size ~/ 100 || got >= release.size) {
            shown = got;
            if (state.value.phase == AltUpdatePhase.downloading) state.value = state.value.copyWith(received: got);
          }
        },
        onDone: () => finished.isCompleted ? null : finished.complete(true),
        onError: (Object e) => finished.isCompleted ? null : finished.completeError(e),
        cancelOnError: true,
      );
      final complete = await finished.future;
      _transfer = null;
      await sink.flush();
      await sink.close();
      sink = null;
      if (!complete) {
        // Paused: what arrived stays in the .part file for later.
        state.value = state.value.copyWith(phase: AltUpdatePhase.paused, received: await part.length());
        return;
      }
      hasher.close();
      if (digest.value.toString() != release.sha256) {
        await part.delete();
        throw const FormatException('the download was damaged');
      }
      await part.rename(file.path);
      state.value = state.value.copyWith(phase: AltUpdatePhase.ready, received: release.size);
    } catch (e) {
      debugPrint('update download failed: $e');
      await sink?.close().catchError((_) {});
      // A damaged file is thrown away; an interrupted one is kept, so Retry carries on from there.
      final kept = await part.exists() ? await part.length() : 0;
      state.value = state.value.copyWith(
        phase: AltUpdatePhase.failed,
        received: kept,
        message: e is FormatException ? 'The download was damaged, so it was thrown away. Try again.' : 'The download stopped. Check your connection and try again.',
      );
    } finally {
      _transfer = null;
      _finished = null;
    }
  }

  /// Stops the download for now; [download] carries on from where it stopped.
  Future<void> pause() async {
    if (state.value.phase != AltUpdatePhase.downloading) return;
    final finished = _finished;
    await _transfer?.cancel();
    if (finished != null && !finished.isCompleted) finished.complete(false);
  }

  /// Hands the downloaded build to Android's installer. The first time, Android asks the person to allow this app
  /// to install updates; after that they tap Install again.
  Future<void> install() async {
    final release = state.value.release;
    if (release == null || state.value.phase != AltUpdatePhase.ready) return;
    try {
      final result = await _channel.invokeMethod<String>('install', {'path': (await _file(release)).path});
      if (result == 'permission') {
        state.value = state.value.copyWith(message: 'Allow installing updates from this app, then tap Install again.');
      } else if (result == 'missing') {
        state.value = state.value.copyWith(phase: AltUpdatePhase.available, received: 0);
      }
    } on PlatformException catch (e) {
      state.value = state.value.copyWith(message: e.message ?? 'Android could not open the installer.');
    }
  }

  Future<http.StreamedResponse> _get(String? token, {int from = 0}) {
    final req = http.Request('GET', Uri.parse('${client.coreUrl}/apps/$_app/release/apk'));
    if (token != null) req.headers['authorization'] = 'Bearer $token';
    if (from > 0) req.headers['range'] = 'bytes=$from-';
    return _http.send(req);
  }

  // The build whose offer was closed, so it stays in the notifications after a restart.
  Future<File> _hiddenFile() async => File('${(await _dir()).path}/$_app-hidden');

  Future<bool> _hiddenOnDisk(AltRelease release) async {
    try {
      final f = await _hiddenFile();
      return await f.exists() && (await f.readAsString()).trim() == '${release.build}';
    } catch (_) {
      return false;
    }
  }

  Future<void> _rememberHidden(AltRelease? release) async {
    if (release == null) return;
    try {
      final f = await _hiddenFile();
      await f.parent.create(recursive: true);
      await f.writeAsString('${release.build}');
    } catch (_) {}
  }

  // In the app's cache folder, which Android's installer reads through the app's FileProvider (`cache-path updates/`).
  Future<Directory> _dir() async => _downloads != null ? _downloads() : Directory('${(await getTemporaryDirectory()).path}/updates');

  Future<File> _file(AltRelease release) async => File('${(await _dir()).path}/$_app-${release.build}.apk');

  static Future<String> _hashOf(File file) async => (await sha256.bind(file.openRead()).first).toString();

  /// Deletes every download of [app]'s builds (the other app, once it is installed).
  Future<void> forgetDownloads() async {
    try {
      final dir = await _dir();
      if (!await dir.exists()) return;
      await for (final f in dir.list()) {
        if (RegExp('/$_app-\\d+\\.apk(\\.part)?\$').hasMatch(f.path.replaceAll('\\', '/'))) await f.delete();
      }
    } catch (_) {}
    if (state.value.phase != AltUpdatePhase.downloading) state.value = AltUpdateState.none;
  }

  /// Deletes downloads of this build or older (left over after an update was installed).
  Future<void> _cleanUp() async {
    try {
      final dir = await _dir();
      if (!await dir.exists()) return;
      await for (final f in dir.list()) {
        // Only this app's own builds: a download of the other ALT app waits to be installed.
        final m = RegExp('/$_app-(\\d+)\\.apk(\\.part)?\$').firstMatch(f.path.replaceAll('\\', '/'));
        if (m != null && int.parse(m.group(1)!) <= build) await f.delete();
      }
    } catch (_) {}
  }
}

class _DigestSink implements Sink<Digest> {
  late Digest value;
  @override
  void add(Digest data) => value = data;
  @override
  void close() {}
}
