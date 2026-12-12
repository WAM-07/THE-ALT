import 'dart:async';
import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:http/http.dart' as http;

import 'client.dart';
import 'errors.dart';
import 'models.dart';

/// One item in the person's ALT inbox (Module 2), the same in every ALT app.
class AltNotification {
  AltNotification(this.j);
  final Map<String, dynamic> j;

  String get id => j['id'] as String;
  String get category => j['category'] as String;
  String get type => j['type'] as String;
  String get title => j['title'] as String;
  String? get body => j['body'] as String?;
  String get platform => j['platform'] as String;
  String? get link => j['link'] as String?;
  Map<String, dynamic> get data => j['data'] is Map ? Map<String, dynamic>.from(j['data'] as Map) : const {};
  bool get read => j['read'] == true;
  DateTime get createdAt => DateTime.parse(j['createdAt'] as String);

  AltNotification markedRead() => AltNotification({...j, 'read': true});

  /// A new message in a chat (ALT Chat in ALTER, a DM in ALTERA). It rings the phone and keeps chat lists live, but
  /// the chat list shows it, so it is not in the inbox list or its unread count.
  bool get isMessage => AltInbox.messageTypes.contains(type);
}

/// Keeps the unread counts live and delivers new notifications as they happen.
/// Uses ALT Core's Server-Sent Events stream on mobile and desktop, and polling on the web
/// (browsers' HTTP client buffers streamed responses).
///
/// Each app lists its own notifications, with a switch to all of ALT (owner, 2026-12-12): [unread] and [list]
/// are this app's (plus security alerts and ALT announcements, which are about the account), [allUnread] and
/// `list(all: true)` are every app's.
class AltInbox {
  /// Notification types that are messages (see [AltNotification.isMessage]); the same list as ALT Core's.
  static const messageTypes = {'chat.message', 'altera.message'};

  AltInbox(this.client, {http.Client? httpClient}) : _http = httpClient ?? http.Client() {
    client.currentUser.addListener(_onAccountChanged);
    unread.addListener(_count);
    waiting.addListener(_count);
    if (client.isSignedIn) start();
  }

  final AltAccountClient client;
  final http.Client _http;

  /// This app's name on ALT Core (`alter`, `altera`, `altar`); null on the staff site, which sees everything.
  String? get app => switch (client.platform) {
        AltPlatform.alter => 'alter',
        AltPlatform.altera => 'altera',
        AltPlatform.altar => 'altar',
        AltPlatform.admin => null,
      };

  /// Whether a notification is in this app's list (the same rule as ALT Core's `platform` filter).
  bool isHere(AltNotification n) => app == null || n.platform == app || n.category == 'security' || n.platform == 'admin';

  /// Unread notifications in this app's list.
  final ValueNotifier<int> unread = ValueNotifier<int>(0);

  /// Unread notifications across ALT (shown on the switch).
  final ValueNotifier<int> allUnread = ValueNotifier<int>(0);

  /// Things waiting on this phone that are not from ALT Core (an update closed at the top of the screen).
  final ValueNotifier<int> waiting = ValueNotifier<int>(0);

  /// For bells: [unread] plus [waiting].
  final ValueNotifier<int> badge = ValueNotifier<int>(0);
  final _incoming = StreamController<AltNotification>.broadcast();

  void _count() => badge.value = unread.value + waiting.value;

  String get _here => app == null ? '' : 'platform=$app';

  void _counts(Object? body, {bool all = false}) {
    if (body is! Map) return;
    final n = (body['unreadCount'] as num?)?.toInt();
    final everywhere = (body['allUnreadCount'] as num?)?.toInt();
    if (n == null) return;
    if (all || app == null) {
      allUnread.value = n;
      if (app == null) unread.value = n;
    } else {
      unread.value = n;
      // An older ALT Core sends one count for everything.
      allUnread.value = everywhere ?? n;
    }
  }

  /// New notifications as they arrive (e.g. to show a snackbar).
  Stream<AltNotification> get incoming => _incoming.stream;

  bool _running = false;
  StreamSubscription<String>? _sub;
  Timer? _retry;
  Timer? _poll;

  void _onAccountChanged() {
    if (client.currentUser.value == null) {
      stop();
      unread.value = 0;
      allUnread.value = 0;
    } else {
      start();
    }
  }

  Future<dynamic> _call(String method, String path, {Object? payload}) async {
    final res = await client.authorizedSend(method, Uri.parse('${client.coreUrl}$path'), body: payload);
    final body = res.body.isEmpty ? null : jsonDecode(res.body);
    if (res.statusCode >= 400) throw AltApiException.fromBody(res.statusCode, body);
    return body;
  }

  /// This app's notifications, or every app's with [all].
  Future<List<AltNotification>> list({bool unreadOnly = false, DateTime? before, int limit = 30, bool all = false}) async {
    final q = <String>[
      'limit=$limit',
      if (unreadOnly) 'unread=true',
      if (before != null) 'before=${Uri.encodeComponent(before.toUtc().toIso8601String())}',
      if (!all && _here.isNotEmpty) _here,
    ];
    final body = Map<String, dynamic>.from(await _call('GET', '/notifications?${q.join('&')}') as Map);
    _counts(body, all: all);
    if (all) unawaited(refreshCount());
    return (body['items'] as List).map((e) => AltNotification(Map<String, dynamic>.from(e as Map))).toList();
  }

  Future<void> markRead(String id) async {
    _counts(await _call('POST', '/notifications/$id/read${_here.isEmpty ? '' : '?$_here'}'));
  }

  /// Module 2: which categories reach the inbox and the phone, and the e-mail digest (`off`, `daily`, `weekly`).
  Future<Map<String, dynamic>> settings() async => Map<String, dynamic>.from(await _call('GET', '/notifications/settings') as Map);

  Future<Map<String, dynamic>> saveSettings({required List<String> muted, required List<String> pushMuted, required String digest}) async =>
      Map<String, dynamic>.from(await _call('PUT', '/notifications/settings', payload: {'muted': muted, 'pushMuted': pushMuted, 'digest': digest}) as Map);

  /// Marks this app's list read, or everything with [all].
  Future<void> markAllRead({bool all = false}) async {
    final body = await _call('POST', '/notifications/read-all${all || _here.isEmpty ? '' : '?$_here'}');
    if (all) {
      unread.value = 0;
      allUnread.value = 0;
    } else {
      _counts(body);
    }
  }

  Future<void> refreshCount() async {
    try {
      _counts(await _call('GET', '/notifications/unread-count${_here.isEmpty ? '' : '?$_here'}'));
    } catch (_) {}
  }

  /// Starts listening (called automatically when someone signs in).
  void start() {
    if (_running || !client.isSignedIn) return;
    _running = true;
    refreshCount();
    if (kIsWeb) {
      _poll = Timer.periodic(const Duration(seconds: 30), (_) => refreshCount());
    } else {
      _connect();
    }
  }

  void stop() {
    _running = false;
    _sub?.cancel();
    _sub = null;
    _retry?.cancel();
    _poll?.cancel();
  }

  Future<void> _connect() async {
    if (!_running) return;
    try {
      final token = await client.accessToken();
      if (token == null) return;
      final req = http.Request('GET', Uri.parse('${client.coreUrl}/notifications/stream${_here.isEmpty ? '' : '?$_here'}'))
        ..headers['authorization'] = 'Bearer $token'
        ..headers['accept'] = 'text/event-stream';
      final res = await _http.send(req);
      if (res.statusCode != 200) throw Exception('stream HTTP ${res.statusCode}');
      String? event;
      final data = StringBuffer();
      _sub = res.stream.transform(utf8.decoder).transform(const LineSplitter()).listen(
        (line) {
          if (line.isEmpty) {
            _dispatch(event, data.toString());
            event = null;
            data.clear();
          } else if (line.startsWith('event:')) {
            event = line.substring(6).trim();
          } else if (line.startsWith('data:')) {
            data.write(line.substring(5).trim());
          }
        },
        onDone: _scheduleReconnect,
        onError: (_) => _scheduleReconnect(),
        cancelOnError: true,
      );
    } catch (_) {
      _scheduleReconnect();
    }
  }

  void _dispatch(String? event, String data) {
    if (event == 'ready') {
      try {
        _counts(jsonDecode(data));
      } catch (_) {}
    } else if (event == 'notification') {
      try {
        final n = AltNotification(Map<String, dynamic>.from(jsonDecode(data) as Map));
        if (!n.isMessage) {
          allUnread.value = allUnread.value + 1;
          if (isHere(n)) unread.value = unread.value + 1;
        }
        _incoming.add(n);
      } catch (_) {}
    }
  }

  void _scheduleReconnect() {
    _sub = null;
    if (!_running) return;
    _retry?.cancel();
    // Access tokens expire every 15 minutes; reconnecting picks up a fresh one.
    _retry = Timer(const Duration(seconds: 3), _connect);
  }

  void dispose() {
    stop();
    client.currentUser.removeListener(_onAccountChanged);
    unread.dispose();
    allUnread.dispose();
    waiting.dispose();
    badge.dispose();
    _incoming.close();
  }
}
