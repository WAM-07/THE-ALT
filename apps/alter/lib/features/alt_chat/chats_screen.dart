import 'dart:async';

import 'package:alt_account/alt_account.dart';
import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../../core/alt/alt_session.dart';
import '../../core/alt/chat_api.dart';
import '../../core/theme/ds.dart';
import '../../shared/ui/ui.dart';

/// ALT Chat (owner's request 2026-12-02): chats with people by username, plus a private chat with each of
/// your AIs where you give it instructions ("ask @soban for his update"). In any chat, type @ to bring
/// your AI or the other person's AI into the conversation.
class ChatsScreen extends StatefulWidget {
  const ChatsScreen({super.key});

  @override
  State<ChatsScreen> createState() => _ChatsScreenState();
}

class _ChatsScreenState extends State<ChatsScreen> {
  List<ChatSummary>? _chats;
  String? _error;
  final _search = TextEditingController();
  List<ChatPerson> _found = const [];
  Timer? _poll;
  Timer? _debounce;

  @override
  void initState() {
    super.initState();
    _load();
    // A light refresh while the list is open: new messages and drafts show up without pulling.
    _poll = Timer.periodic(const Duration(seconds: 6), (_) => _load(quiet: true));
  }

  @override
  void dispose() {
    _poll?.cancel();
    _debounce?.cancel();
    _search.dispose();
    super.dispose();
  }

  Future<void> _load({bool quiet = false}) async {
    try {
      final chats = await chatApi.chats();
      if (!mounted) return;
      setState(() {
        _chats = chats;
        _error = null;
      });
    } on AltApiException catch (e) {
      if (mounted && !quiet) setState(() => _error = e.message);
    } catch (_) {
      if (mounted && !quiet) setState(() => _error = 'Could not reach ALT. Pull down to try again.');
    }
  }

  void _onSearch(String q) {
    _debounce?.cancel();
    _debounce = Timer(const Duration(milliseconds: 300), () async {
      if (q.trim().length < 2) {
        if (mounted) setState(() => _found = const []);
        return;
      }
      try {
        final found = await chatApi.people(q.trim());
        if (mounted) setState(() => _found = found);
      } catch (_) {}
    });
  }

  Future<void> _open(Future<String> Function() opener) async {
    try {
      final id = await opener();
      if (!mounted) return;
      _search.clear();
      setState(() => _found = const []);
      await context.push('/chats/$id');
      _load(quiet: true);
    } on AltApiException catch (e) {
      if (mounted) toast(context, e.message);
    }
  }

  @override
  Widget build(BuildContext context) {
    final chats = _chats;
    final ai = currentAi.value;
    final people = chats?.where((c) => !c.isAssistant).toList() ?? const <ChatSummary>[];
    final assistant = chats?.where((c) => c.isAssistant && c.ai?['id'] == ai?.id).firstOrNull;
    return AltPage(
      onRefresh: _load,
      children: [
        PageHeader(
          eyebrow: 'ALT Chat',
          title: 'Messages',
          subtitle: 'Message anyone on ALT by username. Type @ to bring your AI, or theirs, into the conversation.',
          large: true,
        ),
        Glass(
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 2),
          child: TextField(
            controller: _search,
            onChanged: _onSearch,
            textInputAction: TextInputAction.search,
            onSubmitted: (v) => v.trim().length >= 3 ? _open(() => chatApi.openWith(v.trim())) : null,
            decoration: InputDecoration(
              hintText: 'New chat: search a username',
              border: InputBorder.none,
              prefixIcon: Icon(Icons.search_rounded, color: Ds.textTertiary),
            ),
          ),
        ),
        if (_found.isNotEmpty) ...[
          const SizedBox(height: 10),
          Group(children: [
            for (final p in _found)
              ListRow(icon: Icons.person_outline_rounded, title: p.name, subtitle: '@${p.handle}', onTap: () => _open(() => chatApi.openWith(p.handle))),
          ]),
        ],
        if (ai != null) ...[
          SectionLabel('Your AI'),
          Group(children: [
            ListRow(
              icon: Icons.auto_awesome_outlined,
              title: 'Instruct ${ai.name}',
              subtitle: assistant?.lastText ?? 'e.g. “ask @username what the update is on their project”',
              trailing: Pill(ai.chatMode == 'auto' ? 'Auto' : 'Permission', color: ai.chatMode == 'auto' ? Ds.mint : Ds.amber),
              onTap: () => _open(() => chatApi.openWithAi(ai.id)),
            ),
          ]),
        ],
        SectionLabel('People'),
        if (_error != null) Glass(child: Text(_error!, style: Ds.callout)),
        if (chats == null && _error == null) const Loading(),
        if (chats != null && people.isEmpty)
          const EmptyState(icon: Icons.forum_outlined, title: 'No chats yet', body: 'Search a username above to start one.'),
        if (people.isNotEmpty)
          Group(children: [
            for (final c in people)
              ListRow(
                icon: Icons.person_rounded,
                color: c.unread > 0 ? Ds.iris : Ds.textSecondary,
                title: c.title,
                subtitle: c.lastText ?? c.subtitleHandle,
                trailing: c.drafts > 0
                    ? Pill('${c.drafts} to review', color: Ds.amber)
                    : c.unread > 0
                        ? Pill('${c.unread}', color: Ds.iris)
                        : Text(_when(c.lastMessageAt), style: Ds.caption),
                onTap: () => _open(() async => c.id),
              ),
          ]),
      ],
    );
  }
}

String _when(DateTime t) {
  final local = t.toLocal();
  final now = DateTime.now();
  if (now.difference(local).inHours < 24 && now.day == local.day) {
    return '${local.hour.toString().padLeft(2, '0')}:${local.minute.toString().padLeft(2, '0')}';
  }
  return '${local.day}/${local.month}';
}
