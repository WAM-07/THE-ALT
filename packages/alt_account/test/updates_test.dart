import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:alt_account/alt_account.dart';
import 'package:crypto/crypto.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';

Map<String, dynamic> _session() => {
      'tokenType': 'Bearer',
      'accessToken': 'access-1',
      'accessTokenExpiresIn': 900,
      'refreshToken': 'refresh-1',
      'refreshTokenExpiresAt': '2026-11-10T00:00:00.000Z',
      'sessionId': 's1',
      'user': {
        'id': 'u1',
        'handle': 'wamiq',
        'displayName': 'Wamiq',
        'email': 'w@alt.dev',
        'emailVerified': true,
        'roles': ['creator'],
        'twoFactorEnabled': false,
        'hasPassword': true,
        'createdAt': '2026-10-11T00:00:00.000Z',
        'wallets': [],
        'platforms': [],
      },
    };

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  late Directory dir;
  setUp(() => dir = Directory.systemTemp.createTempSync('alt-updates-'));
  tearDown(() => dir.deleteSync(recursive: true));

  final apk = utf8.encode('PK not really an apk');
  final hash = sha256.convert(apk).toString();

  /// An ALTER on build 100 talking to a Core that offers [build], serving [body] as its APK.
  Future<AltUpdater> updater({int build = 200, List<int>? body, AltInbox? Function(AltAccountClient client)? inbox}) async {
    final mock = MockClient((req) async {
      if (req.url.path == '/core/auth/login') return http.Response(jsonEncode(_session()), 200);
      expect(req.headers['authorization'], 'Bearer access-1');
      return switch (req.url.path) {
        '/core/apps/alter/release' => http.Response(jsonEncode({'release': {'build': build, 'version': '1.0.0', 'sha256': hash, 'size': apk.length, 'notes': 'Chat like a messenger'}}), 200),
        '/core/apps/alter/release/apk' => http.Response.bytes(body ?? apk, 200),
        _ => http.Response('{}', 404),
      };
    });
    final client = AltAccountClient(apiUrl: 'http://gw:8080', platform: AltPlatform.alter, tokenStore: MemoryTokenStore(), httpClient: mock);
    await client.signIn('w@alt.dev', 'pw');
    return AltUpdater(client, build: 100, inbox: inbox?.call(client), httpClient: mock, downloads: () async => dir);
  }

  test('offers a newer build, downloads and checks it, then hands it to Android', () async {
    final u = await updater();
    await u.check();
    expect(u.state.value.phase, AltUpdatePhase.available);
    expect(u.state.value.release!.notes, 'Chat like a messenger');

    await u.download();
    expect(u.state.value.phase, AltUpdatePhase.ready);
    expect(File('${dir.path}/alter-200.apk').readAsBytesSync(), apk);

    final calls = <MethodCall>[];
    TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger.setMockMethodCallHandler(const MethodChannel('alt/updates'), (call) async {
      calls.add(call);
      return 'permission'; // first time: Android asks to allow installing updates
    });
    await u.install();
    expect(calls.single.arguments, {'path': '${dir.path}/alter-200.apk'});
    expect(u.state.value.message, contains('Allow installing updates'));

    // Opened again later (Android may restart the app after the permission): ready at once, no second download.
    final again = await updater();
    await again.check();
    expect(again.state.value.phase, AltUpdatePhase.ready);
  });

  test('never offers this build or an older one; a closed offer waits in the notifications, also after a restart', () async {
    final same = await updater(build: 100);
    await same.check();
    expect(same.state.value.phase, AltUpdatePhase.none);

    late AltInbox inbox;
    final u = await updater(inbox: (c) => inbox = AltInbox(c, httpClient: MockClient((_) async => http.Response('', 503))));
    await u.check();
    expect(u.state.value.hidden, isFalse);
    u.hide();
    // Still offered, now in the notifications: the bell counts it.
    expect(u.state.value.phase, AltUpdatePhase.available);
    expect(u.state.value.hidden, isTrue);
    expect(u.waitingInInbox, isTrue);
    expect(inbox.waiting.value, 1);
    expect(inbox.badge.value, inbox.unread.value + 1);
    await u.check(force: true);
    expect(u.state.value.hidden, isTrue);

    for (var i = 0; i < 50 && !File('${dir.path}/alter-hidden').existsSync(); i++) {
      await Future<void>.delayed(const Duration(milliseconds: 10));
    }
    final again = await updater();
    await again.check();
    expect(again.state.value.hidden, isTrue);
    inbox.dispose();
  });

  test('pauses a download and resumes it where it stopped', () async {
    final big = List<int>.generate(1000, (i) => i % 251);
    final ranges = <String?>[];
    late StreamController<List<int>> body;
    final mock = MockClient.streaming((req, _) async {
      http.StreamedResponse json(Object o) => http.StreamedResponse(Stream.value(utf8.encode(jsonEncode(o))), 200);
      if (req.url.path == '/core/auth/login') return json(_session());
      if (req.url.path == '/core/apps/alter/release') {
        return json({'release': {'build': 200, 'version': '1.0.0', 'sha256': sha256.convert(big).toString(), 'size': big.length}});
      }
      ranges.add(req.headers['range']);
      final from = int.parse(RegExp(r'bytes=(\d+)-').firstMatch(req.headers['range'] ?? 'bytes=0-')!.group(1)!);
      body = StreamController<List<int>>();
      return http.StreamedResponse(body.stream, from > 0 ? 206 : 200, contentLength: big.length - from);
    });
    final client = AltAccountClient(apiUrl: 'http://gw:8080', platform: AltPlatform.alter, tokenStore: MemoryTokenStore(), httpClient: mock);
    await client.signIn('w@alt.dev', 'pw');
    final u = AltUpdater(client, build: 100, httpClient: mock, downloads: () async => dir);
    await u.check();

    final first = u.download();
    await pumpEventQueue();
    body.add(big.sublist(0, 400));
    await pumpEventQueue();
    expect(u.state.value.phase, AltUpdatePhase.downloading);
    expect(u.state.value.received, 400);
    expect(u.state.value.progress, 0.4);
    await u.pause();
    await first;
    expect(u.state.value.phase, AltUpdatePhase.paused);
    expect(File('${dir.path}/alter-200.apk.part').lengthSync(), 400);

    final rest = u.download();
    await pumpEventQueue();
    body.add(big.sublist(400));
    await body.close();
    await rest;
    expect(ranges, [null, 'bytes=400-']);
    expect(u.state.value.phase, AltUpdatePhase.ready);
    expect(File('${dir.path}/alter-200.apk').readAsBytesSync(), big);
  });

  // The apps put the banner in `MaterialApp.builder`, above the navigator's Overlay: nothing in it may need one
  // (a tooltip did, and ALTER showed a red error screen instead of the offer).
  testWidgets('the banner works above the navigator, and closing it moves it to the notifications', (tester) async {
    final u = (await tester.runAsync(() async {
      final u = await updater();
      await u.check();
      return u;
    }))!;
    await tester.pumpWidget(MaterialApp(
      builder: (context, child) => AltUpdateBanner(updater: u, appName: 'ALTER', child: child!),
      home: const Scaffold(body: Text('home')),
    ));
    await tester.pumpAndSettle();
    expect(tester.takeException(), isNull);
    expect(find.text('A new version of ALTER'), findsOneWidget);
    expect(find.text('Update'), findsOneWidget);

    final semantics = tester.ensureSemantics();
    await tester.pump();
    expect(find.bySemanticsLabel('Move to notifications'), findsOneWidget);
    semantics.dispose();
    await tester.tap(find.byIcon(Icons.close_rounded));
    await tester.pumpAndSettle();
    expect(u.state.value.hidden, isTrue);
    // Let the "hidden" marker reach the disk (it keeps the offer in the notifications after a restart).
    final marker = File('${dir.path}/alter-hidden');
    for (var i = 0; i < 50 && !(marker.existsSync() && marker.readAsStringSync() == '200'); i++) {
      await tester.runAsync(() => Future<void>.delayed(const Duration(milliseconds: 20)));
      await tester.pump();
    }
    expect(marker.readAsStringSync(), '200');
    for (var i = 0; i < 3; i++) {
      await tester.runAsync(() => Future<void>.delayed(const Duration(milliseconds: 20))); // and the file is closed
      await tester.pump();
    }
    expect(find.text('A new version of ALTER'), findsNothing);
    expect(find.text('home'), findsOneWidget);
  });

  test('says how much has arrived in megabytes', () {
    const r = AltRelease(build: 2, version: '1.0.0', sha256: '', size: 63333333);
    expect(const AltUpdateState(AltUpdatePhase.downloading, release: r, received: 13 * 1024 * 1024).sizes, '13.0 / 60.4 MB');
  });

  test('a damaged download is thrown away, never installed', () async {
    final u = await updater(body: utf8.encode('PK something else'));
    await u.check();
    await u.download();
    expect(u.state.value.phase, AltUpdatePhase.failed);
    expect(dir.listSync(), isEmpty);
    await u.install();
    expect(u.state.value.phase, AltUpdatePhase.failed);
  });

  test('development builds (no build number) never update themselves', () async {
    final u = await updater();
    expect(AltUpdater(u.client, build: 0).supported, isFalse);
  });

  group('the other ALT app (ALTER offers ALTERA)', () {
    Future<AltUpdater> other({int build = 300}) async {
      final mock = MockClient((req) async {
        if (req.url.path == '/core/auth/login') return http.Response(jsonEncode(_session()), 200);
        expect(req.headers['authorization'], 'Bearer access-1');
        return switch (req.url.path) {
          '/core/apps/altera/release' => http.Response(jsonEncode({'release': {'build': build, 'version': '1.0.0', 'sha256': hash, 'size': apk.length}}), 200),
          '/core/apps/altera/release/apk' => http.Response.bytes(apk, 200),
          _ => http.Response('{}', 404),
        };
      });
      final client = AltAccountClient(apiUrl: 'http://gw:8080', platform: AltPlatform.alter, tokenStore: MemoryTokenStore(), httpClient: mock);
      await client.signIn('w@alt.dev', 'pw');
      return AltUpdater(client, build: 0, app: AltPlatform.altera, httpClient: mock, downloads: () async => dir);
    }

    test('offers any published build of the other app, even from a development build, and downloads it', () async {
      final u = await other();
      expect(u.supported, isTrue);
      await u.check(force: true);
      expect(u.state.value.phase, AltUpdatePhase.available);
      expect(u.state.value.release?.build, 300);
      await u.download();
      expect(u.state.value.phase, AltUpdatePhase.ready);
      expect(File('${dir.path}/altera-300.apk').existsSync(), isTrue);
    });

    test('forgets only the other app\'s downloads once it is installed', () async {
      final u = await other();
      File('${dir.path}/altera-300.apk').writeAsStringSync('x');
      File('${dir.path}/altera-301.apk.part').writeAsStringSync('x');
      File('${dir.path}/alter-200.apk').writeAsStringSync('x');
      await u.forgetDownloads();
      expect(dir.listSync().map((f) => f.path.replaceAll('\\', '/').split('/').last), ['alter-200.apk']);
      expect(u.state.value.phase, AltUpdatePhase.none);
    });
  });
}
