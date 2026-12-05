import 'package:flutter_secure_storage/flutter_secure_storage.dart';

import 'server.dart';

/// Where the long-lived refresh token is kept. Access tokens stay in memory only.
abstract class TokenStore {
  Future<String?> readRefreshToken();
  Future<void> writeRefreshToken(String token);
  Future<void> clear();
}

/// Keychain (iOS) / Keystore-backed encrypted storage (Android). Each ALT server keeps its own sign-in
/// ([AltServer.storageSuffix]), so the fallback never receives the primary's token or the other way round.
class SecureTokenStore implements TokenStore {
  SecureTokenStore({FlutterSecureStorage? storage, String? key})
      : key = key ?? 'alt.refresh_token${AltServer.storageSuffix}',
        _storage = storage ?? const FlutterSecureStorage(aOptions: AndroidOptions(encryptedSharedPreferences: true));

  final FlutterSecureStorage _storage;
  final String key;

  @override
  Future<String?> readRefreshToken() => _storage.read(key: key);

  @override
  Future<void> writeRefreshToken(String token) => _storage.write(key: key, value: token);

  @override
  Future<void> clear() => _storage.delete(key: key);
}

/// For tests and previews.
class MemoryTokenStore implements TokenStore {
  String? _token;

  @override
  Future<String?> readRefreshToken() async => _token;

  @override
  Future<void> writeRefreshToken(String token) async => _token = token;

  @override
  Future<void> clear() async => _token = null;
}
