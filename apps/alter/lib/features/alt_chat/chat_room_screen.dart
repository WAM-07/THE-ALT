import 'dart:async';

import 'package:alt_account/alt_account.dart';
import 'package:flutter/material.dart';

import '../../core/alt/alt_session.dart';
import '../../core/alt/chat_api.dart';
import '../../core/theme/ds.dart';
import '../../shared/ui/ui.dart';

/// One ALT Chat conversation. With a person: type @ to tag your AI or theirs (it answers in the chat,
/// or drafts an answer for its owner in permission mode). With your own AI: tell it what to do, and
/// name someone (@username) to have it message them for you.
class ChatRoomScreen extends StatefulWidget {
  const ChatRoomScreen({super.key, required this.chatId});
  final String chatId;

  @override
  State<ChatRoomScreen> createState() => _ChatRoomScreenState();
}

class _ChatRoomScreenState extends State<ChatRoomScreen> {
  ChatDetail? _chat;
  String? _error;
  final _text = TextEditingController();
  final _scroll = ScrollController();
  bool _sending = false;
  Timer? _poll;

  @override
  void initState() {
    super.initState();
    _load();
    _poll = Timer.periodic(const Duration(seconds: 4), (_) => _load(quiet: true));
    _text.addListener(() => setState(() {}));
  }

  @override
  void dispose() {
    _poll?.cancel();
    _text.dispose();
    _scroll.dispose();
    super.dispose();
  }

  Future<void> _load({bool quiet = false}) async {
    try {
      final chat = await chatApi.chat(widget.chatId);
      if (!mounted) return;
      setState(() {
        _chat = chat;
        _error = null;
      });
    } on AltApiException catch (e) {
      if (mounted && !quiet) setState(() => _error = e.message);
    } catch (_) {
      if (mounted && !quiet) setState(() => _error = 'Could not reach ALT.');
    }
  }

  void _notices(List<String> notices) {
    for (final n in notices) {
      if (mounted) toast(context, n);
    }
  }

  Future<void> _send() async {
    final content = _text.text.trim();
    if (content.isEmpty || _sending) return;
    setState(() => _sending = true);
    try {
      _notices(await chatApi.send(widget.chatId, content));
      _text.clear();
    } on AltApiException catch (e) {
      if (mounted) toast(context, e.message);
    } finally {
      if (mounted) setState(() => _sending = false);
    }
    await _load(quiet: true);
  }

  Future<void> _act(Future<void> Function() action) async {
    try {
      await action();
    } on AltApiException catch (e) {
      if (mounted) toast(context, e.message);
    }
    await _load(quiet: true);
  }

  Future<void> _edit(ChatMessage m) async {
    final text = TextEditingController(text: m.content);
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Edit before sending'),
        content: TextField(controller: text, minLines: 3, maxLines: 8, maxLength: 4000),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Cancel')),
          FilledButton(onPressed: () => Navigator.pop(ctx, true), child: const Text('Send')),
        ],
      ),
    );
    final edited = text.text.trim();
    text.dispose();
    if (ok == true && edited.isNotEmpty) await _act(() async => _notices(await chatApi.sendDraft(m.id, content: edited)));
  }

  /// Adds `@handle ` at the end (replacing a half-typed `@…`). With no handle (the @ button) it adds a bare `@`,
  /// so the suggestions open.
  void _tag(String handle) {
    final t = _text.text;
    final at = t.lastIndexOf('@');
    final base = at >= 0 && !t.substring(at).contains(' ') ? t.substring(0, at) : (t.isEmpty || t.endsWith(' ') ? t : '$t ');
    _text.text = handle.isEmpty ? '$base@' : '$base@$handle ';
    _text.selection = TextSelection.collapsed(offset: _text.text.length);
  }

  Future<void> _toggleMode() async {
    final ai = currentAi.value;
    if (ai == null) return;
    final auto = ai.chatMode != 'auto';
    await _act(() => chatApi.setChatMode(ai.id, auto ? 'auto' : 'permission'));
    await refreshCurrentAi();
    if (mounted) {
      setState(() {});
      toast(context, auto ? '${ai.name} now sends and answers directly (auto).' : '${ai.name} now asks you before anything is sent (permission).');
    }
  }

  @override
  Widget build(BuildContext context) {
    final chat = _chat;
    final title = chat == null ? 'Chat' : (chat.isAssistant ? (chat.ai?['name'] as String? ?? 'Your AI') : chat.withPerson?.name ?? 'Chat');
    final sub = chat == null ? null : (chat.isAssistant ? 'Your AI · instructions stay private' : '@${chat.withPerson?.handle}');
    final messages = chat?.messages.reversed.toList() ?? const <ChatMessage>[];
    final ai = currentAi.value;
    return Backdrop(
      animate: false,
      intensity: 0.35,
      child: Scaffold(
        backgroundColor: Colors.transparent,
        appBar: topBar(
          context,
          title: title,
          actions: [
            if (ai != null)
              Padding(
                padding: const EdgeInsets.only(right: 4),
                child: Center(
                  child: GestureDetector(
                    onTap: _toggleMode,
                    child: Pill(ai.chatMode == 'auto' ? 'Auto' : 'Permission', color: ai.chatMode == 'auto' ? Ds.mint : Ds.amber, icon: Icons.tune_rounded),
                  ),
                ),
              ),
          ],
        ),
        body: SafeArea(
          child: Column(children: [
            if (sub != null) Padding(padding: const EdgeInsets.only(bottom: 4), child: Text(sub, style: Ds.caption)),
            if (_error != null) Padding(padding: const EdgeInsets.all(Ds.gutter), child: Glass(child: Text(_error!, style: Ds.callout))),
            Expanded(
              child: chat == null && _error == null
                  ? const Loading()
                  : messages.isEmpty
                      ? _emptyHint(chat)
                      : ListView.builder(
                          controller: _scroll,
                          reverse: true,
                          padding: const EdgeInsets.fromLTRB(Ds.gutter, 8, Ds.gutter, 8),
                          itemCount: messages.length,
                          itemBuilder: (_, i) => _bubble(messages[i]),
                        ),
            ),
            if (chat != null) _composer(chat),
          ]),
        ),
      ),
    );
  }

  Widget _emptyHint(ChatDetail? chat) => Center(
        child: Padding(
          padding: const EdgeInsets.all(28),
          child: Text(
            chat?.isAssistant == true
                ? 'Tell your AI what to do. Name someone to have it message them for you, e.g.\n“ask @username what the update is on their project”.'
                : 'Say hello. Type @ to bring an AI into the chat: yours, or theirs.',
            style: Ds.callout,
            textAlign: TextAlign.center,
          ),
        ),
      );

  Widget _composer(ChatDetail chat) {
    final typingTag = RegExp(r'@[A-Za-z0-9_.]*$').hasMatch(_text.text);
    final query = typingTag ? _text.text.substring(_text.text.lastIndexOf('@') + 1).toLowerCase() : '';
    final options = <(String, String)>[
      for (final a in chat.taggable) (a.handle, a.mine ? '${a.name} · your AI' : '${a.name} · ${chat.withPerson?.name ?? 'their'}’s AI'),
      if (chat.withPerson != null) (chat.withPerson!.handle, chat.withPerson!.name),
    ].where((o) => o.$1.toLowerCase().startsWith(query)).toList();
    return Padding(
      padding: const EdgeInsets.fromLTRB(12, 4, 12, 10),
      child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        if (typingTag && options.isNotEmpty && !chat.isAssistant)
          Padding(
            padding: const EdgeInsets.only(bottom: 8),
            child: Wrap(spacing: 8, runSpacing: 8, children: [
              for (final o in options)
                ActionChip(
                  avatar: Icon(o.$2.contains('AI') ? Icons.auto_awesome_outlined : Icons.person_outline_rounded, size: 16, color: Ds.iris),
                  label: Text('@${o.$1} · ${o.$2}', style: Ds.caption.copyWith(color: Ds.text)),
                  onPressed: () => _tag(o.$1),
                ),
            ]),
          ),
        Glass(
          padding: const EdgeInsets.fromLTRB(14, 2, 6, 2),
          radius: 26,
          child: Row(crossAxisAlignment: CrossAxisAlignment.end, children: [
            if (!chat.isAssistant)
              IconButton(
                tooltip: 'Tag an AI',
                icon: Icon(Icons.alternate_email_rounded, color: Ds.textSecondary),
                onPressed: () => _tag(''),
              ),
            Expanded(
              child: TextField(
                controller: _text,
                minLines: 1,
                maxLines: 5,
                maxLength: 4000,
                textCapitalization: TextCapitalization.sentences,
                decoration: InputDecoration(
                  hintText: chat.isAssistant ? 'Tell ${chat.ai?['name'] ?? 'your AI'} what to do…' : 'Message',
                  border: InputBorder.none,
                  counterText: '',
                ),
                onSubmitted: (_) => _send(),
              ),
            ),
            IconButton(
              tooltip: 'Send',
              icon: _sending
                  ? SizedBox(width: 20, height: 20, child: CircularProgressIndicator(strokeWidth: 2, color: Ds.iris))
                  : Icon(Icons.send_rounded, color: _text.text.trim().isEmpty ? Ds.textTertiary : Ds.iris),
              onPressed: _sending ? null : _send,
            ),
          ]),
        ),
      ]),
    );
  }

  Widget _bubble(ChatMessage m) {
    final right = m.fromMe;
    final ai = m.ai;
    final who = m.byAi
        ? '✦ ${ai?['name'] ?? 'AI'}${m.fromMe ? ' · your AI' : ' · ${m.person?.name ?? ''}’s AI'}'
        : (m.fromMe ? null : m.person?.name);
    final label = m.draft ? 'DRAFT · ONLY YOU SEE THIS' : (m.origin == 'relay' ? 'SENT FOR ${m.person?.name.toUpperCase() ?? 'ITS OWNER'}' : null);
    final tint = m.draft ? Ds.amber : (m.byAi ? Ds.mint : (right ? Ds.iris : null));
    final time = m.createdAt.toLocal();
    return Align(
      alignment: right ? Alignment.centerRight : Alignment.centerLeft,
      child: ConstrainedBox(
        constraints: BoxConstraints(maxWidth: MediaQuery.sizeOf(context).width * 0.8),
        child: Padding(
          padding: const EdgeInsets.only(bottom: 8),
          child: Glass(
            tint: tint,
            radius: 18,
            padding: const EdgeInsets.fromLTRB(14, 10, 14, 8),
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              if (label != null) Text(label, style: Ds.overline.copyWith(fontSize: 9.5)),
              if (who != null) Text(who, style: Ds.caption.copyWith(fontWeight: FontWeight.w700, color: m.byAi ? Ds.mint : Ds.iris)),
              if (label != null || who != null) const SizedBox(height: 3),
              Text(m.content, style: Ds.body),
              const SizedBox(height: 4),
              Align(
                alignment: Alignment.bottomRight,
                child: Text('${time.hour.toString().padLeft(2, '0')}:${time.minute.toString().padLeft(2, '0')}', style: Ds.caption.copyWith(fontSize: 10.5)),
              ),
              if (m.draft) ...[
                const SizedBox(height: 6),
                Wrap(spacing: 8, runSpacing: 8, children: [
                  Btn('Send', icon: Icons.send_rounded, compact: true, onTap: () => _act(() async => _notices(await chatApi.sendDraft(m.id)))),
                  Btn('Edit', kind: BtnKind.secondary, compact: true, onTap: () => _edit(m)),
                  Btn('Discard', kind: BtnKind.ghost, compact: true, onTap: () => _act(() => chatApi.discardDraft(m.id))),
                ]),
              ],
            ]),
          ),
        ),
      ),
    );
  }
}
