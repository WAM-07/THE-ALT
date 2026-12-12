import 'dart:convert';

import 'package:alt_account/alt_account.dart';
import 'package:flutter/foundation.dart';

import 'ai_api.dart' show media;
import 'alt_session.dart';

/// ALT Chat (owner's request 2026-12-02): a messenger by username where people tag AIs. ALT Core's
/// `/chats` API.
class ChatPerson {
  ChatPerson(this.j);
  final Map<String, dynamic> j;
  String get id => j['id'] as String;
  String get handle => j['handle'] as String;
  String get name => j['name'] as String;
  String? get avatarUrl => j['avatarUrl'] == null ? null : media(j['avatarUrl'] as String);
}

class ChatSummary {
  ChatSummary(this.j);
  final Map<String, dynamic> j;
  String get id => j['id'] as String;
  /// 'direct' (two people) or 'assistant' (you and one of your AIs).
  String get kind => j['kind'] as String;
  bool get isAssistant => kind == 'assistant';
  ChatPerson? get withPerson => j['with'] == null ? null : ChatPerson(Map<String, dynamic>.from(j['with'] as Map));
  Map<String, dynamic>? get ai => j['ai'] == null ? null : Map<String, dynamic>.from(j['ai'] as Map);
  String get title => isAssistant ? (ai?['name'] as String? ?? 'Your AI') : (withPerson?.name ?? 'Chat');
  String get subtitleHandle => isAssistant ? '@${ai?['handle']} · your AI' : '@${withPerson?.handle}';
  String? get lastText {
    final last = j['last'] as Map?;
    if (last == null) return null;
    final by = last['byAi'] as String?;
    final text = by == null ? last['content'] as String : '✦ $by: ${last['content']}';
    // A preview, like any messenger's list: about two lines.
    final flat = text.replaceAll(RegExp(r'\s+'), ' ');
    return flat.length <= 90 ? flat : '${flat.substring(0, 88).trimRight()}…';
  }

  int get unread => (j['unread'] as num?)?.toInt() ?? 0;
  int get drafts => (j['drafts'] as num?)?.toInt() ?? 0;
  /// The other person is typing right now.
  bool get typing => j['typing'] == true;
  DateTime get lastMessageAt => DateTime.parse(j['lastMessageAt'] as String);
}

/// One reaction on a message: which, how many people chose it, and whether I did.
class ChatReaction {
  ChatReaction(this.j);
  final Map<String, dynamic> j;
  String get emoji => j['emoji'] as String;
  int get count => (j['count'] as num).toInt();
  bool get mine => j['mine'] == true;
}

class ChatMessage {
  ChatMessage(this.j);
  final Map<String, dynamic> j;
  String get id => j['id'] as String;
  bool get fromMe => j['fromMe'] == true;
  Map<String, dynamic> get _author => Map<String, dynamic>.from(j['author'] as Map);
  bool get byAi => _author['kind'] == 'ai';
  Map<String, dynamic>? get ai => _author['ai'] == null ? null : Map<String, dynamic>.from(_author['ai'] as Map);
  ChatPerson? get person => _author['person'] == null ? null : ChatPerson(Map<String, dynamic>.from(_author['person'] as Map));
  String get content => j['content'] as String;
  /// 'person', 'tag' (an AI answering a tag), 'relay' (an AI writing for its owner) or 'note'.
  String get origin => j['origin'] as String;
  bool get draft => j['status'] == 'draft';
  /// Ticks on my own sent messages: 'sent', 'delivered' (their app has it) or 'read' (they opened the chat; their AI
  /// reading it does not count). Null for other people's messages and drafts.
  String? get receipt => j['receipt'] as String?;
  List<ChatReaction> get reactions => ((j['reactions'] as List?) ?? []).map((e) => ChatReaction(Map<String, dynamic>.from(e as Map))).toList();
  String? get myReaction => reactions.where((r) => r.mine).map((r) => r.emoji).firstOrNull;
  DateTime get createdAt => DateTime.parse(j['createdAt'] as String);
}

/// Someone I chat with, and their AIs that are in our chat: what the private chat with my AI suggests after @.
class ChatContact extends ChatPerson {
  ChatContact(super.j);
  List<TaggableAi> get ais => ((j['ais'] as List?) ?? []).map((e) => TaggableAi(Map<String, dynamic>.from(e as Map))).toList();
}

/// A chat's profile: the other person's ALTER profile and the AIs in the chat.
class ChatProfile {
  ChatProfile(this.j);
  final Map<String, dynamic> j;
  Map<String, dynamic> get _p => Map<String, dynamic>.from(j['person'] as Map);
  ChatPerson get person => ChatPerson(_p);
  String? get bio => _p['bio'] as String?;
  DateTime get memberSince => DateTime.parse(_p['memberSince'] as String);
  DateTime? get onAlterSince => _p['onAlterSince'] == null ? null : DateTime.parse(_p['onAlterSince'] as String);
  List<ChatAiAccess> get ais => ((j['ais'] as List?) ?? []).map((e) => ChatAiAccess(Map<String, dynamic>.from(e as Map))).toList();
}

class ChatAiAccess {
  ChatAiAccess(this.j);
  final Map<String, dynamic> j;
  String get id => j['id'] as String;
  String get handle => j['handle'] as String;
  String get name => j['name'] as String;
  String? get avatarUrl => j['avatarUrl'] == null ? null : media(j['avatarUrl'] as String);
  bool get mine => j['mine'] == true;
  bool get verified => j['verified'] == true;
  bool get inChat => j['inChat'] == true;
  String get chatMode => j['chatMode'] as String? ?? 'permission';
}

class TaggableAi {
  TaggableAi(this.j);
  final Map<String, dynamic> j;
  String get handle => j['handle'] as String;
  String get name => j['name'] as String;
  bool get mine => j['mine'] == true;
}

class ChatDetail {
  ChatDetail(this.j);
  final Map<String, dynamic> j;
  String get id => j['id'] as String;
  bool get isAssistant => j['kind'] == 'assistant';
  ChatPerson? get withPerson => j['with'] == null ? null : ChatPerson(Map<String, dynamic>.from(j['with'] as Map));
  Map<String, dynamic>? get ai => j['ai'] == null ? null : Map<String, dynamic>.from(j['ai'] as Map);
  List<ChatContact> get contacts => ((j['contacts'] as List?) ?? []).map((e) => ChatContact(Map<String, dynamic>.from(e as Map))).toList();
  List<TaggableAi> get taggable => ((j['taggable'] as List?) ?? []).map((e) => TaggableAi(Map<String, dynamic>.from(e as Map))).toList();
  List<ChatMessage> get messages => ((j['messages'] as List?) ?? []).map((e) => ChatMessage(Map<String, dynamic>.from(e as Map))).toList();
  /// The other person is typing right now.
  bool get typing => j['typing'] == true;
}

class ChatApi {
  const ChatApi();

  Future<dynamic> _call(String method, String path, {Object? body}) async {
    final res = await altAccount.authorizedSend(method, Uri.parse('${altAccount.coreUrl}$path'), body: body);
    final decoded = res.body.isEmpty ? null : jsonDecode(res.body);
    if (res.statusCode >= 400) throw AltApiException.fromBody(res.statusCode, decoded);
    return decoded;
  }

  Future<List<ChatSummary>> chats() async => (await _call('GET', '/chats') as List).map((e) => ChatSummary(Map<String, dynamic>.from(e as Map))).toList();
  Future<List<ChatPerson>> people(String q) async =>
      (await _call('GET', '/chats/people?q=${Uri.encodeQueryComponent(q)}') as List).map((e) => ChatPerson(Map<String, dynamic>.from(e as Map))).toList();
  Future<String> openWith(String handle) async => ((await _call('POST', '/chats', body: {'handle': handle})) as Map)['id'] as String;
  Future<String> openWithAi(String aiId) async => ((await _call('POST', '/chats', body: {'aiId': aiId})) as Map)['id'] as String;
  Future<ChatDetail> chat(String id) async => ChatDetail(Map<String, dynamic>.from(await _call('GET', '/chats/$id') as Map));

  /// Returns the notices (e.g. why a tagged AI could not answer) and what your AI suggests keeping from your private
  /// chat with it (memories waiting for you: `id`, `aiId`, `content`).
  Future<(List<String>, List<Map<String, dynamic>>)> send(String chatId, String content) async {
    final body = Map<String, dynamic>.from(await _call('POST', '/chats/$chatId/messages', body: {'content': content}) as Map);
    return (
      ((body['notices'] as List?) ?? []).cast<String>(),
      ((body['memories'] as List?) ?? []).map((m) => Map<String, dynamic>.from(m as Map)).toList(),
    );
  }

  Future<List<String>> sendDraft(String messageId, {String? content}) async {
    final body = Map<String, dynamic>.from(await _call('POST', '/chats/messages/$messageId/send', body: {if (content != null) 'content': content}) as Map);
    return ((body['notices'] as List?) ?? []).cast<String>();
  }

  Future<void> discardDraft(String messageId) => _call('DELETE', '/chats/messages/$messageId');

  /// Reports a message someone (or their AI) sent you to ALT staff. Returns the case number.
  Future<int> report(String messageId, String reason) async =>
      (((await _call('POST', '/chats/messages/$messageId/report', body: {'reason': reason})) as Map)['caseNumber'] as num).toInt();

  /// The reactions a message can get (the same six as ALTERA's).
  static const reactionChoices = ['❤️', '😂', '😮', '😢', '😡', '👍'];

  /// Reacts to a message (a new one replaces mine); null takes mine back. Returns the message's reactions.
  Future<List<ChatReaction>> react(String messageId, String? emoji) async {
    final body = await _call(emoji == null ? 'DELETE' : 'PUT', '/chats/messages/$messageId/reaction', body: emoji == null ? null : {'emoji': emoji});
    return (((body as Map)['reactions'] as List?) ?? []).map((e) => ChatReaction(Map<String, dynamic>.from(e as Map))).toList();
  }

  /// Tells the other person I am typing (it shows for a few seconds).
  Future<void> typing(String chatId) => _call('POST', '/chats/$chatId/typing');

  Future<ChatProfile> profile(String chatId) async => ChatProfile(Map<String, dynamic>.from(await _call('GET', '/chats/$chatId/profile') as Map));

  /// Adds one of my AIs to this chat, or takes it out.
  Future<void> setAiInChat(String chatId, String aiId, bool inChat) => _call('PUT', '/chats/$chatId/ais/$aiId', body: {'inChat': inChat});

  /// 'auto' or 'permission'.
  Future<void> setChatMode(String aiId, String mode) => _call('PUT', '/ais/$aiId/chat-mode', body: {'mode': mode});
}

const chatApi = ChatApi();

/// How many chats have unread messages: the badge on the Chat tab, kept current by the chat list, new message
/// notifications and leaving a chat.
final ValueNotifier<int> chatUnread = ValueNotifier<int>(0);

/// Re-reads the chats for [chatUnread]; returns them for whoever asked.
Future<List<ChatSummary>?> refreshChatUnread() async {
  try {
    final list = await chatApi.chats();
    chatUnread.value = list.where((c) => c.unread > 0).length;
    return list;
  } catch (_) {
    return null;
  }
}
