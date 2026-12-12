import 'dart:convert';
import 'dart:io';

import 'package:alt_account/alt_account.dart';
import 'package:flutter/material.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';

double _opacityOf(WidgetTester tester, Finder f) => tester.widget<Opacity>(find.ancestor(of: f, matching: find.byType(Opacity)).first).opacity;

void main() {
  setUp(() => FlutterSecureStorage.setMockInitialValues({}));
  tearDown(() => AltDesignController.current.value = AltDesign.fallback);

  test('the newest design is used until the person picks another, and the choice is remembered', () async {
    expect(AltDesign.byName(null), AltDesign.skills);
    expect(AltDesign.byName('nonsense'), AltDesign.skills);
    await AltDesignController.set(AltDesign.original);
    AltDesignController.current.value = AltDesign.motion;
    await AltDesignController.load();
    expect(AltDesignController.design, AltDesign.original);
  });

  testWidgets('Original keeps lists still; Motion and Skills let them rise in', (tester) async {
    Future<double> firstFrame(AltDesign d) async {
      AltDesignController.current.value = d;
      await tester.pumpWidget(MaterialApp(key: ValueKey(d), home: const AltEntrance(index: 2, child: Text('row'))));
      return _opacityOf(tester, find.text('row'));
    }

    expect(await firstFrame(AltDesign.original), 1);
    expect(await firstFrame(AltDesign.motion), 0);
    expect(await firstFrame(AltDesign.skills), 0);
    await tester.pumpAndSettle();
    expect(_opacityOf(tester, find.text('row')), 1);
  });

  testWidgets('Original says an accomplishment with a plain message instead of fireworks', (tester) async {
    AltDesignController.current.value = AltDesign.original;
    await tester.pumpWidget(MaterialApp(
      home: Scaffold(body: Builder(builder: (context) => TextButton(onPressed: () => showAltCelebration(context, title: 'Nova is verified'), child: const Text('go')))),
    ));
    await tester.tap(find.text('go'));
    await tester.pump();
    expect(find.widgetWithText(SnackBar, 'Nova is verified'), findsOneWidget);
  });

  testWidgets('a pressed button knows it is held (Skills tightens its corners)', (tester) async {
    await tester.pumpWidget(MaterialApp(
      home: Center(child: AltPress(onTap: () {}, builder: (context, pressed) => Text(pressed ? 'held' : 'idle'))),
    ));
    final gesture = await tester.startGesture(tester.getCenter(find.text('idle')));
    await tester.pump();
    expect(find.text('held'), findsOneWidget);
    await gesture.up();
    await tester.pumpAndSettle();
    expect(find.text('idle'), findsOneWidget);
  });

  testWidgets('Settings → Design lists the three designs and switches between them', (tester) async {
    await tester.pumpWidget(MaterialApp(
      home: Scaffold(body: Builder(builder: (context) => TextButton(onPressed: () => showAltDesignPicker(context), child: const Text('Design')))),
    ));
    await tester.tap(find.text('Design'));
    await tester.pumpAndSettle();
    expect(find.text('Original'), findsOneWidget);
    expect(find.text('Motion'), findsOneWidget);
    expect(find.text('Skills'), findsOneWidget);
    expect(find.text('Newest'), findsOneWidget);
    await tester.tap(find.text('Motion'));
    await tester.pumpAndSettle();
    expect(AltDesignController.design, AltDesign.motion);
  });

  group('getting the other app', () {
    late Directory dir;
    setUp(() => dir = Directory.systemTemp.createTempSync('alt-get-app-'));
    tearDown(() => dir.deleteSync(recursive: true));

    Future<(AltAccountClient, AltUpdater)> signedIn() async {
      final mock = MockClient((req) async => switch (req.url.path) {
            '/core/auth/login' => http.Response(
                jsonEncode({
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
                }),
                200),
            '/core/apps/altera/release' => http.Response(jsonEncode({'release': {'build': 7, 'version': '1.0.0', 'sha256': 'x', 'size': 62914560}}), 200),
            _ => http.Response('{}', 404),
          });
      final client = AltAccountClient(apiUrl: 'http://gw:8080', platform: AltPlatform.alter, tokenStore: MemoryTokenStore(), httpClient: mock);
      await client.signIn('w@alt.dev', 'pw');
      return (client, AltUpdater(client, build: 0, app: AltPlatform.altera, httpClient: mock, downloads: () async => dir));
    }

    // The sheet reads the download folder (real file I/O): let it run, a turn at a time, until the spinner is gone.
    Future<void> settleFiles(WidgetTester tester) async {
      for (var i = 0; i < 40 && find.byType(CircularProgressIndicator).evaluate().isNotEmpty; i++) {
        await tester.runAsync(() => Future<void>.delayed(const Duration(milliseconds: 20)));
        await tester.pump(const Duration(milliseconds: 20));
      }
    }

    Future<void> open(WidgetTester tester, AltAccountClient client, AltUpdater updater, {required bool installed}) async {
      await tester.pumpWidget(MaterialApp(
        home: Scaffold(
          body: Builder(
            builder: (context) => TextButton(
              onPressed: () => showAltGetAppSheet(context,
                  client: client, handoff: AltHandoff(client), app: AltPlatform.altera, updater: updater, installed: (_) async => installed),
              child: const Text('ALTERA'),
            ),
          ),
        ),
      ));
      await tester.tap(find.text('ALTERA'));
      // A spinner turns while it checks, so pump a fixed time instead of settling.
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 400));
    }

    testWidgets('offers to download it when it is not on the phone', (tester) async {
      final (client, updater) = await tester.runAsync(signedIn) ?? (throw StateError('no client'));
      await open(tester, client, updater, installed: false);
      await settleFiles(tester);
      expect(find.text('Get ALTERA'), findsOneWidget);
      expect(find.text('Download ALTERA (60 MB)'), findsOneWidget);
    });

    testWidgets('offers to open it, signed in, once it is installed', (tester) async {
      final (client, updater) = await tester.runAsync(signedIn) ?? (throw StateError('no client'));
      await open(tester, client, updater, installed: true);
      await settleFiles(tester);
      expect(find.text('ALTERA is installed'), findsOneWidget);
      expect(find.text('Open ALTERA'), findsOneWidget);
    });
  });
}
