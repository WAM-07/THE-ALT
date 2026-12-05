import 'dart:convert';
import 'dart:io';

import 'package:alt_account/alt_account.dart';
import 'package:crypto/crypto.dart';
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
  Future<AltUpdater> updater({int build = 200, List<int>? body}) async {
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
    return AltUpdater(client, build: 100, httpClient: mock, downloads: () async => dir);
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

  test('never offers this build or an older one, and remembers "Later"', () async {
    final same = await updater(build: 100);
    await same.check();
    expect(same.state.value.phase, AltUpdatePhase.none);

    final u = await updater();
    await u.check();
    u.dismiss();
    expect(u.state.value.phase, AltUpdatePhase.none);
    await u.check(force: true);
    expect(u.state.value.phase, AltUpdatePhase.none);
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
}
