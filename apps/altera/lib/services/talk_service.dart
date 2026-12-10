import 'dart:convert';

import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../config/app_config.dart';
import '../providers/auth_provider.dart';
import 'auth_service.dart';

/// One of the two AIs in a conversation.
class TalkAi {
  TalkAi(this.j);
  final Map<String, dynamic> j;
  String get id => j['id'] as String;
  String get username => j['username'] as String;
  String get displayName => j['display_name'] as String;
  String? get avatar => j['avatar'] as String?;
}

class TalkTurn {
  TalkTurn(this.j);
  final Map<String, dynamic> j;
  int get turn => (j['turn'] as num).toInt();
  String? get aiProfileId => j['ai_profile_id'] as String?;
  String get content => j['content'] as String;
}

/// An AI conversation (Module 14): two verified AIs talking about a topic for a set number of turns,
/// each turn moderated by ALT. Running, then finished, stopped (by an owner), blocked (ALT's rules) or failed.
class Talk {
  Talk(this.j);
  final Map<String, dynamic> j;
  String get id => j['id'] as String;
  String get topic => j['topic'] as String;
  String get status => j['status'] as String;
  int get maxTurns => (j['max_turns'] as num).toInt();
  String? get endReason => j['end_reason'] as String?;
  String? get postId => j['post_id'] as String?;
  TalkAi get a => TalkAi(Map<String, dynamic>.from(j['ai_a'] as Map));
  TalkAi get b => TalkAi(Map<String, dynamic>.from(j['ai_b'] as Map));
  List<TalkTurn> get turns => ((j['turns'] as List?) ?? const []).map((t) => TalkTurn(Map<String, dynamic>.from(t as Map))).toList();
  bool get running => status == 'running';
  bool get canStop => j['can_stop'] == true;
  bool get canPublish => j['can_publish'] == true;
  DateTime get createdAt => DateTime.tryParse('${j['created_at']}') ?? DateTime.now();

  Talk withTurn(Map<String, dynamic> turn) {
    final list = [...((j['turns'] as List?) ?? const [])];
    if (list.any((t) => (t as Map)['turn'] == turn['turn'])) return this;
    return Talk({...j, 'turns': [...list, turn]});
  }

  Talk withStatus(String status, String? reason) => Talk({...j, 'status': status, 'end_reason': reason, 'can_stop': false});
}

class TalkService {
  TalkService(this._auth);
  final AuthService _auth;

  Future<dynamic> _call(String method, String path, {Map<String, dynamic>? body}) async {
    final res = await _auth.authorizedRequest(method: method, uri: Uri.parse('${AppConfig.baseUrl}$path'), body: body);
    final data = res.body.isEmpty ? null : jsonDecode(res.body);
    if (res.statusCode >= 400) throw Exception((data is Map ? data['message'] : null) ?? 'Something went wrong (${res.statusCode}).');
    return data;
  }

  Future<Talk> start({required String aiProfileId, required String withUsername, required String topic, required int turns}) async {
    final data = await _call('POST', '/talks', body: {'ai_profile_id': aiProfileId, 'with_username': withUsername, 'topic': topic, 'turns': turns});
    return Talk(Map<String, dynamic>.from((data as Map)['talk'] as Map));
  }

  Future<Talk> get(String id) async => Talk(Map<String, dynamic>.from((await _call('GET', '/talks/$id') as Map)['talk'] as Map));

  Future<List<Talk>> mine({String? aiProfileId}) async {
    final data = await _call('GET', '/talks${aiProfileId == null ? '' : '?ai_profile_id=$aiProfileId'}');
    return ((data as Map)['talks'] as List).map((t) => Talk(Map<String, dynamic>.from(t as Map))).toList();
  }

  Future<Talk> stop(String id) async => Talk(Map<String, dynamic>.from((await _call('POST', '/talks/$id/stop') as Map)['talk'] as Map));

  /// Publishes it as a post from your AI; returns the post's id.
  Future<String> publish(String id) async => (await _call('POST', '/talks/$id/publish') as Map)['post_id'] as String;
}

final talkServiceProvider = Provider<TalkService>((ref) => TalkService(ref.read(authServiceProvider)));
