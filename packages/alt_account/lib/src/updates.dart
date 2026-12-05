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

enum AltUpdatePhase { none, available, downloading, ready, failed }

class AltUpdateState {
  const AltUpdateState(this.phase, {this.release, this.progress = 0, this.message});
  static const none = AltUpdateState(AltUpdatePhase.none);

  final AltUpdatePhase phase;
  final AltRelease? release;

  /// 0 to 1 while downloading.
  final double progress;

  /// Why it failed, or what the person has to do (allow installing updates).
  final String? message;
}

/// The in-app updater for ALTER and ALTERA on Android (owner, 2026-12-05): the team installs the apps by hand, so
/// a new build is published on ALT Core instead of sent around. The app asks Core for the newest build; if it is
/// newer than this one, [AltUpdateBanner] offers it; it downloads with the person's ALT token, is checked against
/// its SHA-256, and goes to Android's installer, which asks the person and installs it only if it is signed with
/// the same key as the app (so a wrong file can never replace the app).
///
/// [build] is this app's build number (`--dart-define=ALT_BUILD`, set by `deploy/beta/build-apks.ps1`); 0 means a
/// development build, which never updates itself.
class AltUpdater {
  AltUpdater(this.client, {required this.build, http.Client? httpClient, Future<Directory> Function()? downloads})
      : _http = httpClient ?? http.Client(),
        _downloads = downloads;

  final AltAccountClient client;
  final int build;
  final http.Client _http;
  final Future<Directory> Function()? _downloads;

  final ValueNotifier<AltUpdateState> state = ValueNotifier<AltUpdateState>(AltUpdateState.none);

  static const _channel = MethodChannel('alt/updates');
  static const _every = Duration(minutes: 15);

  DateTime? _checkedAt;
  int? _dismissed;
  bool _started = false;
  // ignore: unused_field
  AppLifecycleListener? _lifecycle;

  String get _app => client.platform.name;

  /// Only release builds on Android update themselves.
  bool get supported => !kIsWeb && defaultTargetPlatform == TargetPlatform.android && build > 0;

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
    if (phase == AltUpdatePhase.downloading || phase == AltUpdatePhase.ready) return;
    final now = DateTime.now();
    if (!force && _checkedAt != null && now.difference(_checkedAt!) < _every) return;
    _checkedAt = now;
    try {
      final res = await client.authorizedSend('GET', Uri.parse('${client.coreUrl}/apps/$_app/release'));
      if (res.statusCode != 200) return;
      final raw = (jsonDecode(res.body) as Map<String, dynamic>)['release'];
      if (raw == null) return;
      final release = AltRelease.fromJson(raw as Map<String, dynamic>);
      if (release.build <= build || release.build == _dismissed) return;
      // Downloaded earlier (e.g. Android restarted the app after the person allowed installing updates).
      final file = await _file(release);
      if (await file.exists() && await _hashOf(file) == release.sha256) {
        state.value = AltUpdateState(AltUpdatePhase.ready, release: release);
      } else {
        state.value = AltUpdateState(AltUpdatePhase.available, release: release);
      }
    } catch (e) {
      debugPrint('update check failed: $e');
    }
  }

  /// Hides the offer until the next build is published.
  void dismiss() {
    if (state.value.phase == AltUpdatePhase.downloading) return;
    _dismissed = state.value.release?.build;
    state.value = AltUpdateState.none;
  }

  /// Downloads the offered build, then offers to install it.
  Future<void> download() async {
    final release = state.value.release;
    if (release == null || state.value.phase == AltUpdatePhase.downloading) return;
    state.value = AltUpdateState(AltUpdatePhase.downloading, release: release);
    final file = await _file(release);
    final part = File('${file.path}.part');
    try {
      await part.parent.create(recursive: true);
      var res = await _get(release, await client.accessToken());
      if (res.statusCode == 401 && await client.refresh()) res = await _get(release, await client.accessToken());
      if (res.statusCode != 200) throw HttpException('the server answered ${res.statusCode}');
      final total = res.contentLength ?? release.size;
      final sink = part.openWrite();
      final digest = _DigestSink();
      final hasher = sha256.startChunkedConversion(digest);
      var got = 0;
      var shown = 0.0;
      try {
        await for (final chunk in res.stream) {
          sink.add(chunk);
          hasher.add(chunk);
          got += chunk.length;
          final p = total > 0 ? got / total : 0.0;
          if (p - shown >= 0.01 || p >= 1) {
            shown = p;
            state.value = AltUpdateState(AltUpdatePhase.downloading, release: release, progress: p.clamp(0, 1).toDouble());
          }
        }
      } finally {
        await sink.close();
        hasher.close();
      }
      if (digest.value.toString() != release.sha256) {
        await part.delete();
        throw const FormatException('the download was damaged');
      }
      await part.rename(file.path);
      state.value = AltUpdateState(AltUpdatePhase.ready, release: release);
    } catch (e) {
      debugPrint('update download failed: $e');
      if (await part.exists()) await part.delete().catchError((_) => part);
      state.value = AltUpdateState(AltUpdatePhase.failed, release: release, message: 'The download did not finish. Check your connection and try again.');
    }
  }

  /// Hands the downloaded build to Android's installer. The first time, Android asks the person to allow this app
  /// to install updates; after that they tap Install again.
  Future<void> install() async {
    final release = state.value.release;
    if (release == null || state.value.phase != AltUpdatePhase.ready) return;
    try {
      final result = await _channel.invokeMethod<String>('install', {'path': (await _file(release)).path});
      if (result == 'permission') {
        state.value = AltUpdateState(AltUpdatePhase.ready, release: release, message: 'Allow installing updates from this app, then tap Install again.');
      } else if (result == 'missing') {
        state.value = AltUpdateState(AltUpdatePhase.available, release: release);
      }
    } on PlatformException catch (e) {
      state.value = AltUpdateState(AltUpdatePhase.ready, release: release, message: e.message ?? 'Android could not open the installer.');
    }
  }

  Future<http.StreamedResponse> _get(AltRelease release, String? token) {
    final req = http.Request('GET', Uri.parse('${client.coreUrl}/apps/$_app/release/apk'));
    if (token != null) req.headers['authorization'] = 'Bearer $token';
    return _http.send(req);
  }

  // In the app's cache folder, which Android's installer reads through the app's FileProvider (`cache-path updates/`).
  Future<Directory> _dir() async => _downloads != null ? _downloads() : Directory('${(await getTemporaryDirectory()).path}/updates');

  Future<File> _file(AltRelease release) async => File('${(await _dir()).path}/$_app-${release.build}.apk');

  static Future<String> _hashOf(File file) async => (await sha256.bind(file.openRead()).first).toString();

  /// Deletes downloads of this build or older (left over after an update was installed).
  Future<void> _cleanUp() async {
    try {
      final dir = await _dir();
      if (!await dir.exists()) return;
      await for (final f in dir.list()) {
        final m = RegExp(r'-(\d+)\.apk(\.part)?$').firstMatch(f.path);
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
