import 'dart:async';

import 'package:http/http.dart' as http;

/// Which ALT server the app talks to (owner, 2026-12-05): a primary, the public server, and an optional fallback,
/// the laptop demo reached over USB (`adb reverse tcp:8080 tcp:8080`). Both addresses are fixed when the app is built
/// (`--dart-define=ALT_API_URL=...` and `ALT_API_URL_FALLBACK=...`); nobody can point the app anywhere else.
///
/// The choice is made once, at start-up, before anything talks to ALT: the two servers hold different accounts, AIs
/// and tokens, so switching in the middle of a session would mix them. To switch, close the app and open it again.
class AltServer {
  AltServer._();

  static String _current = '';
  static bool _isFallback = false;

  /// The chosen gateway address ('' before [choose] runs).
  static String get current => _current;

  /// True when the primary did not answer and the fallback did.
  static bool get isFallback => _isFallback;

  /// Added to the names under which sign-ins are stored, so each server keeps its own. Empty for the primary, so
  /// sign-ins made before the fallback existed are kept.
  static String get storageSuffix => _isFallback ? '@fallback' : '';

  /// Tries the primary, then the fallback, [rounds] times, and keeps the first that answers as ALT. If neither
  /// answers, stays on the primary (the app then shows its usual "can't reach ALT" messages).
  static Future<String> choose({
    required String primary,
    String fallback = '',
    int rounds = 2,
    http.Client? client,
    Duration primaryTimeout = const Duration(seconds: 4),
    Duration fallbackTimeout = const Duration(seconds: 2),
  }) async {
    _current = _trim(primary);
    _isFallback = false;
    final backup = _trim(fallback);
    if (backup.isEmpty || backup == _current) return _current;
    final http.Client c = client ?? http.Client();
    try {
      for (var round = 0; round < rounds; round++) {
        if (await _isAlt(c, _current, primaryTimeout)) return _current;
        if (await _isAlt(c, backup, fallbackTimeout)) {
          _current = backup;
          _isFallback = true;
          return _current;
        }
      }
      return _current;
    } finally {
      if (client == null) c.close();
    }
  }

  /// For tests: forget the choice.
  static void reset() {
    _current = '';
    _isFallback = false;
  }

  /// ALT Core's health check, so a captive portal or another program on the port does not count.
  static Future<bool> _isAlt(http.Client c, String base, Duration timeout) async {
    try {
      final res = await c.get(Uri.parse('$base/core/health')).timeout(timeout);
      return res.statusCode == 200 && res.body.contains('"core"');
    } catch (_) {
      return false;
    }
  }

  static String _trim(String url) => url.endsWith('/') ? url.substring(0, url.length - 1) : url;
}
