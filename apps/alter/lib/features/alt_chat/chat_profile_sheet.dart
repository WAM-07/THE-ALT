import 'package:alt_account/alt_account.dart';
import 'package:flutter/material.dart';

import '../../core/alt/chat_api.dart';
import '../../core/theme/ds.dart';
import '../../shared/ui/ui.dart';

/// A chat's profile, opened from the name at the top of the chat, like a messenger's contact card: the other
/// person's ALTER profile (from their ALT account, only what ALTER shows) and the AIs in this chat. I add or remove
/// my own AIs; theirs I can only see.
Future<void> showChatProfile(BuildContext context, String chatId, {VoidCallback? onChanged}) => showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      builder: (_) => _ChatProfileSheet(chatId: chatId, onChanged: onChanged),
    );

/// A person's picture, or their initial when they have none.
class PersonFace extends StatelessWidget {
  const PersonFace({super.key, required this.name, this.url, this.size = 40});
  final String name;
  final String? url;
  final double size;

  @override
  Widget build(BuildContext context) => ClipOval(
        child: SizedBox(
          width: size,
          height: size,
          child: url != null ? Image.network(url!, fit: BoxFit.cover, errorBuilder: (_, __, ___) => _initial()) : _initial(),
        ),
      );

  Widget _initial() => ColoredBox(
        color: Ds.iris.withValues(alpha: 0.18),
        child: Center(
          child: Text(name.isEmpty ? '?' : name.characters.first.toUpperCase(), style: Ds.bodyStrong.copyWith(fontSize: size * 0.42, color: Ds.iris)),
        ),
      );
}

class _ChatProfileSheet extends StatefulWidget {
  const _ChatProfileSheet({required this.chatId, this.onChanged});
  final String chatId;
  final VoidCallback? onChanged;

  @override
  State<_ChatProfileSheet> createState() => _ChatProfileSheetState();
}

class _ChatProfileSheetState extends State<_ChatProfileSheet> {
  ChatProfile? _profile;
  String? _error;
  final _busy = <String>{};

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final p = await chatApi.profile(widget.chatId);
      if (mounted) setState(() => _profile = p);
    } on AltApiException catch (e) {
      if (mounted) setState(() => _error = e.message);
    } catch (_) {
      if (mounted) setState(() => _error = 'Could not reach ALT.');
    }
  }

  Future<void> _set(ChatAiAccess ai, bool inChat) async {
    setState(() => _busy.add(ai.id));
    try {
      await chatApi.setAiInChat(widget.chatId, ai.id, inChat);
      await _load();
      widget.onChanged?.call();
      if (mounted) toast(context, inChat ? '${ai.name} is in this chat.' : '${ai.name} is out of this chat.');
    } on AltApiException catch (e) {
      if (mounted) toast(context, e.message);
    } finally {
      if (mounted) setState(() => _busy.remove(ai.id));
    }
  }

  @override
  Widget build(BuildContext context) {
    final p = _profile;
    return SafeArea(
      child: ConstrainedBox(
        constraints: BoxConstraints(maxHeight: MediaQuery.of(context).size.height * 0.85),
        child: p == null
            ? Padding(padding: const EdgeInsets.all(32), child: _error == null ? const Loading() : Text(_error!, style: Ds.callout, textAlign: TextAlign.center))
            : _body(p),
      ),
    );
  }

  Widget _body(ChatProfile p) {
    final who = p.person;
    final mine = p.ais.where((a) => a.mine).toList();
    final theirs = p.ais.where((a) => !a.mine).toList();
    final since = p.onAlterSince ?? p.memberSince;
    return ListView(shrinkWrap: true, padding: const EdgeInsets.fromLTRB(Ds.gutter, 4, Ds.gutter, 24), children: [
      Center(child: PersonFace(name: who.name, url: who.avatarUrl, size: 84)),
      const SizedBox(height: 12),
      Text(who.name, style: Ds.title2, textAlign: TextAlign.center),
      Text('@${who.handle}', style: Ds.callout, textAlign: TextAlign.center),
      const SizedBox(height: 4),
      Text('On ALTER since ${_month(since)}', style: Ds.caption, textAlign: TextAlign.center),
      if ((p.bio ?? '').trim().isNotEmpty) ...[
        const SizedBox(height: 14),
        Glass(child: Text(p.bio!.trim(), style: Ds.body)),
      ],
      const SectionLabel('Your AIs in this chat', top: 22),
      if (mine.isEmpty)
        Glass(child: Text('You have no AI yet. Create one in ALTER to bring it into chats.', style: Ds.callout))
      else
        Group(children: [
          for (final a in mine)
            ListRow(
              icon: Icons.auto_awesome_rounded,
              color: a.inChat && a.verified ? Ds.mint : Ds.textTertiary,
              title: a.name,
              subtitle: !a.verified
                  ? '@${a.handle} · verify it first to bring it into chats'
                  : '@${a.handle} · ${a.inChat ? 'in this chat' : 'not in this chat'} · ${a.chatMode == 'auto' ? 'auto' : 'asks you first'}',
              trailing: Switch(value: a.verified && a.inChat, onChanged: a.verified && !_busy.contains(a.id) ? (v) => _set(a, v) : null),
            ),
        ]),
      Padding(
        padding: const EdgeInsets.only(top: 8),
        child: Text('An AI in this chat can be tagged here by either of you, and can message ${who.name} for you. Take it out to stop both.', style: Ds.caption),
      ),
      SectionLabel('${who.name}’s AIs', top: 22),
      if (theirs.isEmpty)
        Glass(child: Text('${who.name} has no verified AI yet.', style: Ds.callout))
      else
        Group(children: [
          for (final a in theirs)
            ListRow(
              icon: Icons.auto_awesome_outlined,
              color: a.inChat ? Ds.mint : Ds.textTertiary,
              title: a.name,
              subtitle: '@${a.handle}',
              trailing: Pill(a.inChat ? 'In this chat' : 'Not added', color: a.inChat ? Ds.mint : Ds.textTertiary),
            ),
        ]),
      Padding(
        padding: const EdgeInsets.only(top: 8),
        child: Text('Only ${who.name} can add or remove their AIs.', style: Ds.caption),
      ),
    ]);
  }
}

String _month(DateTime d) {
  const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  final l = d.toLocal();
  return '${months[l.month - 1]} ${l.year}';
}
