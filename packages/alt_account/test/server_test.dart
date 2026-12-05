import 'package:alt_account/alt_account.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';

const _primary = 'https://alt.example';
const _fallback = 'http://localhost:8080';

/// A network where only [up] answer as ALT; every other address fails like an unreachable host.
MockClient _network(Set<String> up, List<String> asked, {String body = '{"service":"core","status":"ok"}'}) =>
    MockClient((req) async {
      asked.add(req.url.origin);
      if (up.contains(req.url.origin)) return http.Response(body, 200);
      throw http.ClientException('unreachable', req.url);
    });

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUp(() {
    AltServer.reset();
    FlutterSecureStorage.setMockInitialValues({});
  });

  test('uses the primary when it answers, without asking the fallback', () async {
    final asked = <String>[];
    expect(await AltServer.choose(primary: '$_primary/', fallback: _fallback, client: _network({_primary}, asked)), _primary);
    expect(AltServer.isFallback, isFalse);
    expect(AltServer.storageSuffix, '');
    expect(asked, [_primary]);
  });

  test('uses the fallback when the primary does not answer', () async {
    final asked = <String>[];
    expect(await AltServer.choose(primary: _primary, fallback: _fallback, client: _network({_fallback}, asked)), _fallback);
    expect(AltServer.isFallback, isTrue);
    expect(AltServer.storageSuffix, '@fallback');
    expect(asked, [_primary, _fallback]);
  });

  test('tries both in turn, then stays on the primary when neither answers', () async {
    final asked = <String>[];
    expect(await AltServer.choose(primary: _primary, fallback: _fallback, rounds: 2, client: _network({}, asked)), _primary);
    expect(AltServer.isFallback, isFalse);
    expect(asked, [_primary, _fallback, _primary, _fallback]);
  });

  test('something else answering on the port is not ALT', () async {
    final asked = <String>[];
    final c = _network({_primary, _fallback}, asked, body: '<html>Wi-Fi login</html>');
    expect(await AltServer.choose(primary: _primary, fallback: _fallback, rounds: 1, client: c), _primary);
    expect(AltServer.isFallback, isFalse);
  });

  test('without a fallback, nothing is probed', () async {
    final asked = <String>[];
    expect(await AltServer.choose(primary: _primary, client: _network({}, asked)), _primary);
    expect(asked, isEmpty);
  });

  test('each server keeps its own sign-in and its own list of accounts', () async {
    final user = AltUser.fromJson({'id': 'u1', 'handle': 'wamiq', 'displayName': 'Wamiq', 'email': 'wamiq@demo.alt', 'createdAt': '2026-12-05T00:00:00Z'});
    await AltServer.choose(primary: _primary, fallback: _fallback, client: _network({_primary}, []));
    await SecureTokenStore().writeRefreshToken('primary-token');
    await AltKnownAccounts().remember(user);

    await AltServer.choose(primary: _primary, fallback: _fallback, client: _network({_fallback}, []));
    expect(await SecureTokenStore().readRefreshToken(), isNull);
    expect(await AltKnownAccounts().list(), isEmpty);
    await SecureTokenStore().writeRefreshToken('laptop-token');

    await AltServer.choose(primary: _primary, fallback: _fallback, client: _network({_primary}, []));
    expect(await SecureTokenStore().readRefreshToken(), 'primary-token');
    expect((await AltKnownAccounts().list()).single.id, 'u1');
  });
}
