import 'dart:async';

import 'package:alt_account/alt_account.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../../core/alt/ai_api.dart';
import '../../core/alt/alt_session.dart';
import '../../core/alt/chat_api.dart';
import '../../core/theme/ds.dart';
import '../../shared/ui/ui.dart';
import 'chat_profile_sheet.dart';

/// One ALT Chat conversation. With a person: type @ to tag your AI or theirs (it answers in the chat,
/// or drafts an answer for its owner in permission mode); tap their name for their profile and the AIs in the chat.
/// With your own AI: tell it what to do, and tag someone (@ suggests the people you chat with) to have it message
/// them for you.
///
/// Sending works like a messenger (owner's request 2026-12-05): the text leaves the box at once and shows with a
/// clock until ALT has it, then ticks: sent, delivered (their app has it), read in the accent blue (they opened the
/// chat; their AI reading it does not count). A red mark means it was not sent: tap to try again.
///
/// Holding a message (owner's request 2026-12-12, like Instagram's chats) lifts it and opens Copy, Report (for what
/// someone else sent) and the reactions. Three dots show while the other person types or an AI writes.
class ChatRoomScreen extends StatefulWidget {
  const ChatRoomScreen({super.key, required this.chatId});
  final String chatId;

  @override
  State<ChatRoomScreen> createState() => _ChatRoomScreenState();
}

/// A message I sent that ALT has not confirmed yet.
class _Outgoing {
  _Outgoing(this.content, this.knownIds, {required this.expectsAi});
  final String content;
  /// The messages the chat had when it was sent: the first new message of mine with the same text is this one.
  final Set<String> knownIds;
  /// An AI will answer it (the private chat with my AI, or a tag), so show that it is writing.
  final bool expectsAi;
  final at = DateTime.now();
  bool sending = false;
  bool failed = false;
}

class _ChatRoomScreenState extends State<ChatRoomScreen> with WidgetsBindingObserver {
  ChatDetail? _chat;
  String? _error;
  final _text = TextEditingController();
  final _scroll = ScrollController();
  final _outgoing = <_Outgoing>[];
  Timer? _poll;
  // Only an open, visible chat counts as read: no polling while the app is in the background.
  bool _visible = true;
  // Each message's bubble, to lift it out when it is held.
  final _bubbleKeys = <String, GlobalKey>{};
  // Messages already on screen: only new ones rise in (the first load comes in staggered).
  final _shown = <String>{};
  DateTime _typingSaid = DateTime(2000);

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _load();
    _poll = Timer.periodic(const Duration(seconds: 4), (_) {
      if (_visible) _load(quiet: true);
    });
    _text.addListener(() {
      setState(() {});
      _sayTyping();
    });
  }

  /// Tells the other person I am typing, at most every three seconds.
  void _sayTyping() {
    final chat = _chat;
    if (chat == null || chat.isAssistant || _text.text.trim().isEmpty) return;
    if (DateTime.now().difference(_typingSaid) < const Duration(seconds: 3)) return;
    _typingSaid = DateTime.now();
    chatApi.typing(chat.id).catchError((_) {});
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    _visible = state == AppLifecycleState.resumed;
    if (_visible) _load(quiet: true);
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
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
        // A message that failed after ALT saved it was sent after all.
        final waiting = _waiting(chat).toSet();
        _outgoing.removeWhere((o) => o.failed && !waiting.contains(o));
      });
    } on AltApiException catch (e) {
      if (mounted && !quiet) setState(() => _error = e.message);
    } catch (_) {
      if (mounted && !quiet) setState(() => _error = 'Could not reach ALT.');
    }
  }

  /// My outgoing messages the chat does not show yet.
  List<_Outgoing> _waiting(ChatDetail chat) {
    final claimed = <String>{};
    final waiting = <_Outgoing>[];
    for (final o in _outgoing) {
      final m = chat.messages.where((m) => m.fromMe && !m.byAi && m.content == o.content && !o.knownIds.contains(m.id) && !claimed.contains(m.id)).firstOrNull;
      if (m == null) {
        waiting.add(o);
      } else {
        claimed.add(m.id);
      }
    }
    return waiting;
  }

  void _notices(List<String> notices) {
    for (final n in notices) {
      if (mounted) toast(context, n);
    }
  }

  /// What your AI suggests keeping from your private chat: used in every chat once you keep it (also in You → Memories).
  void _offerMemories(List<Map<String, dynamic>> memories) {
    for (final m in memories) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(
        duration: const Duration(seconds: 10),
        persist: false,
        content: Text('Keep “${m['content']}”?'),
        action: SnackBarAction(
          label: 'Keep',
          onPressed: () => aiApi.decideMemory(m['aiId'] as String, m['id'] as String, true).then((_) => refreshCurrentAi()).catchError((_) => null),
        ),
      ));
    }
  }

  void _send() {
    final chat = _chat;
    final content = _text.text.trim();
    if (content.isEmpty || chat == null) return;
    final tagsAi = chat.taggable.any((a) => content.toLowerCase().contains('@${a.handle.toLowerCase()}'));
    final o = _Outgoing(content, {for (final m in chat.messages) m.id}, expectsAi: chat.isAssistant || tagsAi);
    _text.clear();
    _typingSaid = DateTime(2000);
    setState(() => _outgoing.add(o));
    if (_scroll.hasClients) _scroll.animateTo(0, duration: const Duration(milliseconds: 250), curve: Curves.easeOut);
    _deliver(o);
  }

  Future<void> _deliver(_Outgoing o) async {
    setState(() {
      o.sending = true;
      o.failed = false;
    });
    try {
      final (notices, memories) = await chatApi.send(widget.chatId, o.content);
      _notices(notices);
      _offerMemories(memories);
      await _load(quiet: true);
      if (mounted) setState(() => _outgoing.remove(o));
    } on AltApiException catch (e) {
      if (mounted) setState(() => o.failed = true);
      if (mounted) toast(context, e.message);
      await _load(quiet: true);
    } catch (_) {
      if (mounted) setState(() => o.failed = true);
      await _load(quiet: true);
    } finally {
      if (mounted) setState(() => o.sending = false);
    }
  }

  Future<void> _act(Future<void> Function() action) async {
    try {
      await action();
    } on AltApiException catch (e) {
      if (mounted) toast(context, e.message);
    }
    await _load(quiet: true);
  }

  static const _reportReasons = ['Harassment or bullying', 'Threats or violence', 'Hate speech', 'Sexual content', 'Spam or scam', 'Something else'];

  Future<void> _report(ChatMessage m) async {
    final reason = await showModalBottomSheet<String>(
      context: context,
      useRootNavigator: true,
      builder: (ctx) => SafeArea(
        child: Padding(
          padding: const EdgeInsets.fromLTRB(20, 16, 20, 8),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text('Report this message', style: Ds.title2),
              const SizedBox(height: 4),
              Text('ALT staff will see it, with the few messages before it. The sender is not told who reported it.', style: Ds.caption),
              const SizedBox(height: 8),
              for (final r in _reportReasons) ListRow(title: r, icon: Icons.flag_outlined, color: Ds.rose, onTap: () => Navigator.pop(ctx, r)),
            ],
          ),
        ),
      ),
    );
    if (reason == null || !mounted) return;
    try {
      final number = await chatApi.report(m.id, reason);
      if (mounted) toast(context, 'Reported (#${number.toString().padLeft(4, '0')}). ALT staff will review it.');
    } on AltApiException catch (e) {
      if (mounted) toast(context, e.message);
    }
  }

  /// Holding a message: it lifts out and a menu grows from it, with Copy, Report and the reactions underneath.
  void _menu(ChatDetail chat, ChatMessage m, {required bool right, required Color? tint, required List<Widget> children}) {
    final anchor = altRectOf(_bubbleKeys[m.id]!);
    if (anchor == null) return;
    final removed = m.content == 'Removed by ALT';
    final reportable = !m.fromMe && !m.draft && !chat.isAssistant && !removed;
    showAltMessageMenu(
      context,
      anchor: anchor,
      alignRight: right,
      preview: _box(right: right, tint: tint, children: children),
      actions: [
        if (!removed)
          AltMenuAction('Copy', Icons.copy_rounded, () {
            Clipboard.setData(ClipboardData(text: m.content));
            toast(context, 'Copied');
          }),
        if (reportable) AltMenuAction('Report', Icons.flag_outlined, () => _report(m), destructive: true),
      ],
      reactions: m.draft || removed ? const [] : ChatApi.reactionChoices,
      chosen: m.myReaction,
      onReact: (emoji) => _react(m, emoji),
    );
  }

  /// Shows my reaction at once, then what ALT has.
  Future<void> _react(ChatMessage m, String? emoji) async {
    final raw = ((_chat?.j['messages'] as List?) ?? const []).cast<Map>().where((x) => x['id'] == m.id).firstOrNull;
    if (raw == null) return;
    final mine = m.myReaction;
    final next = [
      for (final r in m.reactions)
        if (!r.mine) r.j else if (r.count > 1) {...r.j, 'count': r.count - 1, 'mine': false},
    ];
    if (emoji != null) {
      final i = next.indexWhere((r) => r['emoji'] == emoji);
      if (i >= 0) {
        next[i] = {...next[i], 'count': (next[i]['count'] as num) + 1, 'mine': true};
      } else {
        next.add({'emoji': emoji, 'count': 1, 'mine': true});
      }
    }
    if (mine == emoji) return;
    setState(() => raw['reactions'] = next);
    try {
      final saved = await chatApi.react(m.id, emoji);
      if (mounted) setState(() => raw['reactions'] = [for (final r in saved) r.j]);
    } on AltApiException catch (e) {
      if (mounted) toast(context, e.message);
      await _load(quiet: true);
    } catch (_) {
      await _load(quiet: true);
    }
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
    final messages = chat?.messages.reversed.toList() ?? const <ChatMessage>[];
    final waiting = chat == null ? const <_Outgoing>[] : _waiting(chat).reversed.toList();
    final writing = chat != null && _outgoing.any((o) => o.sending && o.expectsAi);
    final typing = chat != null && chat.typing && !writing;
    // The first load comes in staggered from the newest; after that only new messages rise in (not mine, which
    // replace the bubble that was already showing).
    final firstLoad = _shown.isEmpty;
    if (chat != null) {
      WidgetsBinding.instance.addPostFrameCallback((_) => _shown.addAll(chat.messages.map((m) => m.id)));
    }
    // Newest at the bottom: the AI writing (or the other person typing), my unconfirmed messages, then the chat.
    final items = <Widget Function(int)>[
      if (writing) (_) => AltEntrance(key: const ValueKey('writing'), child: _writing(chat)),
      if (typing) (_) => AltEntrance(key: const ValueKey('typing'), child: _typing(chat)),
      for (final o in waiting) (_) => AltEntrance(key: ObjectKey(o), child: _outgoingBubble(o)),
      for (final m in messages)
        (i) => AltEntrance(
              key: ValueKey(m.id),
              index: firstLoad ? i : 0,
              play: firstLoad || (!_shown.contains(m.id) && !(m.fromMe && !m.byAi)),
              child: _bubble(chat!, m),
            ),
    ];
    final ai = currentAi.value;
    return Backdrop(
      animate: false,
      intensity: 0.35,
      child: Scaffold(
        backgroundColor: Colors.transparent,
        appBar: topBar(
          context,
          titleWidget: _title(chat),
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
            if (_error != null) Padding(padding: const EdgeInsets.all(Ds.gutter), child: Glass(child: Text(_error!, style: Ds.callout))),
            Expanded(
              child: chat == null && _error == null
                  ? const Loading()
                  : items.isEmpty
                      ? _emptyHint(chat)
                      : ListView.builder(
                          controller: _scroll,
                          reverse: true,
                          padding: const EdgeInsets.fromLTRB(Ds.gutter, 8, Ds.gutter, 8),
                          itemCount: items.length,
                          itemBuilder: (_, i) => items[i](i),
                        ),
            ),
            if (chat != null) _composer(chat),
          ]),
        ),
      ),
    );
  }

  /// The name at the top. With a person it opens their profile and the AIs in the chat.
  Widget _title(ChatDetail? chat) {
    if (chat == null) return const Text('Chat');
    if (chat.isAssistant) {
      return Column(crossAxisAlignment: CrossAxisAlignment.start, mainAxisSize: MainAxisSize.min, children: [
        Text(chat.ai?['name'] as String? ?? 'Your AI', overflow: TextOverflow.ellipsis),
        Text('Your AI · instructions stay private', style: Ds.caption, overflow: TextOverflow.ellipsis),
      ]);
    }
    final who = chat.withPerson;
    return Semantics(
      button: true,
      label: 'Profile of ${who?.name ?? 'this person'}',
      child: GestureDetector(
        behavior: HitTestBehavior.opaque,
        onTap: () => showChatProfile(context, chat.id, onChanged: () => _load(quiet: true)),
        child: Row(mainAxisSize: MainAxisSize.min, children: [
          PersonFace(name: who?.name ?? '?', url: who?.avatarUrl, size: 34),
          const SizedBox(width: 10),
          Flexible(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, mainAxisSize: MainAxisSize.min, children: [
              Text(who?.name ?? 'Chat', overflow: TextOverflow.ellipsis),
              Text('@${who?.handle ?? ''} · tap for profile', style: Ds.caption, overflow: TextOverflow.ellipsis),
            ]),
          ),
        ]),
      ),
    );
  }

  Widget _emptyHint(ChatDetail? chat) => Center(
        child: Padding(
          padding: const EdgeInsets.all(28),
          child: Text(
            chat?.isAssistant == true
                ? 'Tell your AI what to do. Type @ to pick someone you chat with and have it message them for you, e.g.\n“ask @username what the update is on their project”.'
                : 'Say hello. Type @ to bring an AI into the chat: yours, or theirs.',
            style: Ds.callout,
            textAlign: TextAlign.center,
          ),
        ),
      );

  /// Who can be tagged here: in a chat with someone, the AIs in it and that person; in the private chat with my AI,
  /// the people I chat with and their AIs in our chats. Matches the username's start or any part of the name.
  List<({String handle, String name, String note, bool ai})> _options(ChatDetail chat, String query) {
    final all = chat.isAssistant
        ? [
            for (final c in chat.contacts) ...[
              for (final a in c.ais) (handle: a.handle, name: a.name, note: '${c.name}’s AI', ai: true),
              (handle: c.handle, name: c.name, note: 'person', ai: false),
            ],
          ]
        : [
            for (final a in chat.taggable) (handle: a.handle, name: a.name, note: a.mine ? 'your AI' : '${chat.withPerson?.name ?? 'their'}’s AI', ai: true),
            if (chat.withPerson != null) (handle: chat.withPerson!.handle, name: chat.withPerson!.name, note: 'person', ai: false),
          ];
    final q = query.toLowerCase();
    return all.where((o) => o.handle.toLowerCase().startsWith(q) || o.name.toLowerCase().contains(q)).take(8).toList();
  }

  Widget _composer(ChatDetail chat) {
    final typingTag = RegExp(r'@[A-Za-z0-9_.]*$').hasMatch(_text.text);
    final query = typingTag ? _text.text.substring(_text.text.lastIndexOf('@') + 1) : '';
    final options = typingTag ? _options(chat, query) : const <({String handle, String name, String note, bool ai})>[];
    return Padding(
      padding: const EdgeInsets.fromLTRB(12, 4, 12, 10),
      child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        if (typingTag && options.isNotEmpty)
          Padding(
            padding: const EdgeInsets.only(bottom: 8),
            child: SingleChildScrollView(
              scrollDirection: Axis.horizontal,
              child: Row(children: [
                for (final o in options)
                  Padding(
                    padding: const EdgeInsets.only(right: 8),
                    child: ActionChip(
                      avatar: Icon(o.ai ? Icons.auto_awesome_outlined : Icons.person_outline_rounded, size: 16, color: Ds.iris),
                      label: Text('${o.name} · @${o.handle}', style: Ds.caption.copyWith(color: Ds.text)),
                      tooltip: o.note,
                      onPressed: () => _tag(o.handle),
                    ),
                  ),
              ]),
            ),
          )
        else if (typingTag && chat.isAssistant && chat.contacts.isEmpty)
          Padding(
            padding: const EdgeInsets.only(bottom: 8, left: 6),
            child: Text('Start a chat with someone first; then you can tag them here.', style: Ds.caption),
          ),
        // Like a messenger: a rounded field (with @ to tag) and a round send button beside it.
        Row(crossAxisAlignment: CrossAxisAlignment.end, children: [
          Expanded(
            child: Container(
              padding: const EdgeInsets.fromLTRB(2, 0, 12, 0),
              decoration: BoxDecoration(color: Ds.bgRaised, borderRadius: BorderRadius.circular(24), border: Border.all(color: Ds.hairline)),
              child: Row(crossAxisAlignment: CrossAxisAlignment.end, children: [
                IconButton(
                  tooltip: chat.isAssistant ? 'Tag someone' : 'Tag an AI',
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
                      enabledBorder: InputBorder.none,
                      focusedBorder: InputBorder.none,
                      filled: false,
                      counterText: '',
                    ),
                    onSubmitted: (_) => _send(),
                  ),
                ),
              ]),
            ),
          ),
          const SizedBox(width: 8),
          Semantics(
            button: true,
            label: 'Send',
            child: AltPress(
              onTap: _send,
              scale: 0.86,
              child: Container(
                width: 48,
                height: 48,
                decoration: BoxDecoration(color: Ds.iris, shape: BoxShape.circle),
                child: Icon(Icons.send_rounded, color: Ds.onAccent, size: 21),
              ),
            ),
          ),
        ]),
      ]),
    );
  }

  /// A bubble, like a messenger's: mine on the right in the accent, everyone else's on the left, a small corner as
  /// the tail. [tint] colours AI messages and drafts.
  /// Held, the bubble dips a little; [below] sits under it (the reactions).
  Widget _shell({required bool right, Color? tint, required List<Widget> children, VoidCallback? onTap, VoidCallback? onLongPress, Key? bubbleKey, Widget? below}) {
    final box = KeyedSubtree(key: bubbleKey, child: _box(right: right, tint: tint, children: children));
    return Align(
      alignment: right ? Alignment.centerRight : Alignment.centerLeft,
      child: ConstrainedBox(
        constraints: BoxConstraints(maxWidth: MediaQuery.sizeOf(context).width * 0.8),
        child: Padding(
          padding: const EdgeInsets.only(bottom: 6),
          child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: right ? CrossAxisAlignment.end : CrossAxisAlignment.start, children: [
            if (onTap == null && onLongPress == null) box else AltPress(onTap: onTap, onLongPress: onLongPress, scale: 0.97, haptic: false, child: box),
            if (below != null) Padding(padding: const EdgeInsets.fromLTRB(8, 3, 8, 0), child: below),
          ]),
        ),
      ),
    );
  }

  Widget _box({required bool right, Color? tint, required List<Widget> children}) {
    final base = Ds.bgRaised;
    final color = tint != null
        ? Color.alphaBlend(tint.withValues(alpha: Ds.isLight ? 0.14 : 0.18), base)
        : right
            ? Color.alphaBlend(Ds.iris.withValues(alpha: Ds.isLight ? 0.18 : 0.30), base)
            : base;
    const r = Radius.circular(16);
    const tail = Radius.circular(4);
    return Container(
      padding: const EdgeInsets.fromLTRB(12, 8, 12, 6),
      decoration: BoxDecoration(
        color: color,
        borderRadius: BorderRadius.only(topLeft: right ? r : tail, topRight: right ? tail : r, bottomLeft: r, bottomRight: r),
        border: Border.all(color: Ds.hairline),
      ),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: children),
    );
  }

  /// The time and, on my messages, the ticks.
  Widget _footer(DateTime at, String? tick) => Align(
        alignment: Alignment.bottomRight,
        child: Row(mainAxisSize: MainAxisSize.min, children: [
          Text('${at.hour.toString().padLeft(2, '0')}:${at.minute.toString().padLeft(2, '0')}', style: Ds.caption.copyWith(fontSize: 10.5)),
          if (tick != null) ...[const SizedBox(width: 4), _tick(tick)],
        ]),
      );

  Widget _tick(String state) {
    final (icon, color, label) = switch (state) {
      'sending' => (Icons.schedule_rounded, Ds.textTertiary, 'Sending'),
      'sent' => (Icons.done_rounded, Ds.textTertiary, 'Sent'),
      'delivered' => (Icons.done_all_rounded, Ds.textTertiary, 'Delivered'),
      'read' => (Icons.done_all_rounded, Ds.sky, 'Read'),
      _ => (Icons.error_outline_rounded, Ds.rose, 'Not sent'),
    };
    return Tooltip(message: label, child: Icon(icon, size: 15, color: color, semanticLabel: label));
  }

  Widget _outgoingBubble(_Outgoing o) => _shell(
        right: true,
        tint: o.failed ? Ds.rose : Ds.iris,
        onTap: o.failed ? () => _deliver(o) : null,
        children: [
          Text(o.content, style: Ds.body),
          const SizedBox(height: 4),
          if (o.failed)
            Row(mainAxisSize: MainAxisSize.min, children: [
              Flexible(child: Text('Not sent · tap to try again', style: Ds.caption.copyWith(color: Ds.rose))),
              const SizedBox(width: 6),
              GestureDetector(
                onTap: () => setState(() => _outgoing.remove(o)),
                child: Text('Remove', style: Ds.caption.copyWith(fontWeight: FontWeight.w700)),
              ),
              const SizedBox(width: 6),
              _tick('failed'),
            ])
          else
            _footer(o.at, 'sending'),
        ],
      );

  Widget _writing(ChatDetail chat) {
    final name = chat.isAssistant ? (chat.ai?['name'] as String? ?? 'Your AI') : 'An AI';
    return _shell(right: false, tint: Ds.mint, children: [
      Row(mainAxisSize: MainAxisSize.min, children: [
        Flexible(child: Text('✦ $name is writing', style: Ds.caption.copyWith(color: Ds.mint, fontWeight: FontWeight.w700))),
        const SizedBox(width: 8),
        AltTypingDots(color: Ds.mint, size: 5),
      ]),
    ]);
  }

  /// The other person is typing.
  Widget _typing(ChatDetail chat) => _shell(right: false, children: [
        Padding(padding: const EdgeInsets.symmetric(vertical: 5), child: AltTypingDots(color: Ds.textSecondary)),
      ]);

  Widget _bubble(ChatDetail chat, ChatMessage m) {
    // The private chat with my AI reads like any chat: me on the right, my AI on the left.
    final right = m.fromMe && !(chat.isAssistant && m.byAi);
    final ai = m.ai;
    final who = m.byAi
        ? '✦ ${ai?['name'] ?? 'AI'}${m.fromMe ? ' · your AI' : ' · ${m.person?.name ?? ''}’s AI'}'
        : (m.fromMe ? null : m.person?.name);
    final label = m.draft ? 'DRAFT · ONLY YOU SEE THIS' : (m.origin == 'relay' ? 'SENT FOR ${m.person?.name.toUpperCase() ?? 'ITS OWNER'}' : null);
    final tint = m.draft ? Ds.amber : (m.byAi ? Ds.mint : (right ? Ds.iris : null));
    final children = <Widget>[
      if (label != null) Text(label, style: Ds.overline.copyWith(fontSize: 9.5)),
      if (who != null) Text(who, style: Ds.caption.copyWith(fontWeight: FontWeight.w700, color: m.byAi ? Ds.mint : Ds.iris)),
      if (label != null || who != null) const SizedBox(height: 3),
      Text(m.content, style: Ds.body),
      const SizedBox(height: 4),
      _footer(m.createdAt.toLocal(), right ? m.receipt : null),
      if (m.draft) ...[
        const SizedBox(height: 6),
        Wrap(spacing: 8, runSpacing: 8, children: [
          Btn('Send', icon: Icons.send_rounded, compact: true, onTap: () => _act(() async => _notices(await chatApi.sendDraft(m.id)))),
          Btn('Edit', kind: BtnKind.secondary, compact: true, onTap: () => _edit(m)),
          Btn('Discard', kind: BtnKind.ghost, compact: true, onTap: () => _act(() => chatApi.discardDraft(m.id))),
        ]),
      ],
    ];
    final reactions = m.reactions;
    return _shell(
      right: right,
      tint: tint,
      bubbleKey: _bubbleKeys.putIfAbsent(m.id, GlobalKey.new),
      // Hold for Copy, Report and the reactions.
      onLongPress: () => _menu(chat, m, right: right, tint: tint, children: children),
      below: reactions.isEmpty
          ? null
          : AltReactionChips(
              reactions: [for (final r in reactions) (emoji: r.emoji, count: r.count, mine: r.mine)],
              onTap: (emoji) => _react(m, m.myReaction == emoji ? null : emoji),
            ),
      children: children,
    );
  }
}
