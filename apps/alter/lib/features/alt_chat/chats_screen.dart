import 'dart:async';

import 'package:alt_account/alt_account.dart';
import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../../core/alt/ai_api.dart';
import '../../core/alt/alt_session.dart';
import '../../core/alt/chat_api.dart';
import '../../core/theme/ds.dart';
import '../../shared/ui/ui.dart';
import 'chat_profile_sheet.dart';

/// Chat, where ALTER opens (owner, 2026-12-05), laid out like a messenger: one list, newest first, of
/// - chats with people (ALT Chat, by username; type @ in a chat to bring an AI in),
/// - the private chat with each AI you own, where you tell it what to do ("ask @soban for his update"),
/// - the AIs you rent or subscribe to, and the ones whose rental or subscription ended (read only).
class ChatsScreen extends StatefulWidget {
  const ChatsScreen({super.key});

  @override
  State<ChatsScreen> createState() => _ChatsScreenState();
}

enum _Filter { all, unread, people, ais }

/// One row of the list.
class _Entry {
  _Entry({required this.title, required this.subtitle, required this.avatar, required this.onTap, this.at, this.unread = 0, this.drafts = 0, this.ai = false, this.ended = false, this.tag, this.typing = false});
  final String title;
  final String subtitle;
  final Widget avatar;
  final VoidCallback onTap;
  final DateTime? at;
  final int unread;
  final int drafts;
  final bool ai;
  final bool ended;
  /// "Your AI", "Rented"… after the name.
  final String? tag;
  /// The other person is typing.
  final bool typing;
}

class _ChatsScreenState extends State<ChatsScreen> with WidgetsBindingObserver {
  List<ChatSummary>? _chats;
  // The rows rise in only the first time the list shows, not on every refresh.
  bool _listShown = false;
  String? _error;
  _Filter _filter = _Filter.all;
  String _query = '';
  final _search = TextEditingController();
  Timer? _poll;
  StreamSubscription<AltNotification>? _live;
  bool _visible = true;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _load();
    if (accountAis.value == null) loadAccountAis();
    // New messages show up at once (the live ALT notifications), with a light refresh as a fallback.
    _live = altInbox.incoming.listen((n) {
      if (n.type.startsWith('chat.')) _load(quiet: true);
    });
    _poll = Timer.periodic(const Duration(seconds: 8), (_) {
      if (_visible) _load(quiet: true);
    });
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
    _live?.cancel();
    _search.dispose();
    super.dispose();
  }

  Future<void> _load({bool quiet = false}) async {
    try {
      final chats = await chatApi.chats();
      chatUnread.value = chats.where((c) => c.unread > 0).length;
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

  Future<void> _refresh() => Future.wait([_load(), loadAccountAis()]);

  Future<void> _open(Future<String> Function() opener) async {
    try {
      final id = await opener();
      if (!mounted) return;
      await context.push('/chats/$id');
      _load(quiet: true);
    } on AltApiException catch (e) {
      if (mounted) toast(context, e.message);
    }
  }

  /// Everything in one list, newest first; rented and ended AIs without messages here go last.
  List<_Entry> _entries(List<ChatSummary> chats, List<AccountAi> ais) {
    final entries = <_Entry>[];
    for (final c in chats.where((c) => !c.isAssistant)) {
      final who = c.withPerson;
      entries.add(_Entry(
        title: c.title,
        subtitle: c.lastText ?? c.subtitleHandle,
        avatar: PersonFace(name: who?.name ?? '?', url: who?.avatarUrl, size: 52),
        at: c.lastMessageAt,
        unread: c.unread,
        drafts: c.drafts,
        typing: c.typing,
        onTap: () => _open(() async => c.id),
      ));
    }
    for (final a in ais) {
      if (a.owned) {
        final room = chats.where((c) => c.isAssistant && c.ai?['id'] == a.id).firstOrNull;
        entries.add(_Entry(
          title: a.name,
          tag: 'Your AI',
          subtitle: room?.lastText ?? 'Tell it what to do, or ask it to message someone',
          avatar: AiAvatar(ai: a, size: 52),
          at: room?.lastMessageAt,
          unread: room?.unread ?? 0,
          drafts: room?.drafts ?? 0,
          ai: true,
          onTap: () => _open(() => chatApi.openWithAi(a.id)),
        ));
      } else if (!a.soldByMe) {
        entries.add(_Entry(
          title: a.name,
          tag: a.active ? (a.role == 'subscriber' ? 'Subscribed' : 'Rented') : 'Ended',
          subtitle: a.label,
          avatar: Opacity(opacity: a.active ? 1 : 0.5, child: AiAvatar(ai: a, size: 52)),
          ai: true,
          ended: !a.active,
          onTap: () => context.push(a.active ? '/talk/${a.id}' : '/held/${a.id}'),
        ));
      }
    }
    int rank(_Entry e) => e.at != null ? 0 : (e.ended ? 2 : 1);
    entries.sort((a, b) {
      final r = rank(a).compareTo(rank(b));
      if (r != 0) return r;
      return (b.at ?? DateTime(0)).compareTo(a.at ?? DateTime(0));
    });
    return entries;
  }

  bool _keep(_Entry e) {
    final q = _query.trim().toLowerCase();
    if (q.isNotEmpty && !e.title.toLowerCase().contains(q)) return false;
    return switch (_filter) {
      _Filter.all => true,
      _Filter.unread => e.unread > 0 || e.drafts > 0,
      _Filter.people => !e.ai,
      _Filter.ais => e.ai,
    };
  }

  Future<void> _newChat() async {
    final handle = await showModalBottomSheet<String>(context: context, isScrollControlled: true, useRootNavigator: true, builder: (_) => const _NewChatSheet());
    if (handle != null && mounted) await _open(() => chatApi.openWith(handle));
  }

  @override
  Widget build(BuildContext context) {
    final chats = _chats;
    if (chats != null && !_listShown) WidgetsBinding.instance.addPostFrameCallback((_) => _listShown = true);
    return Backdrop(
      animate: false,
      intensity: 0.25,
      child: Scaffold(
        backgroundColor: Colors.transparent,
        floatingActionButton: FloatingActionButton(
          heroTag: 'new-chat',
          tooltip: 'New chat',
          backgroundColor: Ds.iris,
          foregroundColor: Ds.onAccent,
          onPressed: _newChat,
          child: const Icon(Icons.add_comment_rounded),
        ),
        body: SafeArea(
          bottom: false,
          child: ValueListenableBuilder<List<AccountAi>?>(
            valueListenable: accountAis,
            builder: (context, ais, _) {
              final all = chats == null ? const <_Entry>[] : _entries(chats, ais ?? const []);
              final shown = all.where(_keep).toList();
              return RefreshIndicator(
                onRefresh: _refresh,
                color: Ds.iris,
                backgroundColor: Ds.sheet,
                child: CustomScrollView(physics: const AlwaysScrollableScrollPhysics(parent: BouncingScrollPhysics()), slivers: [
                  SliverToBoxAdapter(child: _header()),
                  if (_error != null) SliverToBoxAdapter(child: Padding(padding: const EdgeInsets.all(Ds.gutter), child: Glass(child: Text(_error!, style: Ds.callout)))),
                  if (chats == null && _error == null) const SliverToBoxAdapter(child: Loading()),
                  if (chats != null && shown.isEmpty)
                    SliverToBoxAdapter(
                      child: Padding(
                        padding: const EdgeInsets.fromLTRB(32, 48, 32, 0),
                        child: Text(
                          all.isEmpty ? 'No chats yet. Tap the button below to message someone by their username.' : 'Nothing here.',
                          style: Ds.callout,
                          textAlign: TextAlign.center,
                        ),
                      ),
                    ),
                  // The rows come in a few ms apart the first time the list shows.
                  SliverList.builder(itemCount: shown.length, itemBuilder: (_, i) => AltEntrance(index: i, play: !_listShown, child: _row(shown[i]))),
                  const SliverToBoxAdapter(child: SizedBox(height: 96)),
                ]),
              );
            },
          ),
        ),
      ),
    );
  }

  Widget _header() => Padding(
        padding: const EdgeInsets.fromLTRB(Ds.gutter, 10, 12, 4),
        child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          Row(children: [
            Expanded(child: Text('Chats', style: Ds.title1)),
            ValueListenableBuilder<int>(
              valueListenable: altInbox.badge,
              builder: (context, n, _) => RoundIconButton(
                icon: Icons.notifications_none_rounded,
                tooltip: 'Notifications',
                size: 42,
                onTap: () => context.push('/inbox'),
                badge: n == 0
                    ? null
                    : Container(
                        padding: const EdgeInsets.symmetric(horizontal: 5, vertical: 1),
                        constraints: const BoxConstraints(minWidth: 18),
                        decoration: BoxDecoration(color: Ds.rose, borderRadius: BorderRadius.circular(9), border: Border.all(color: Ds.bg, width: 2)),
                        child: Text(n > 9 ? '9+' : '$n', textAlign: TextAlign.center, style: Ds.caption.copyWith(color: Ds.onAccent, fontSize: 10.5, fontWeight: FontWeight.w700)),
                      ),
              ),
            ),
          ]),
          const SizedBox(height: 12),
          Container(
            height: 44,
            padding: const EdgeInsets.symmetric(horizontal: 14),
            decoration: BoxDecoration(color: Ds.glassStrong, borderRadius: BorderRadius.circular(22)),
            child: Row(children: [
              Icon(Icons.search_rounded, color: Ds.textTertiary, size: 21),
              const SizedBox(width: 10),
              Expanded(
                child: TextField(
                  controller: _search,
                  onChanged: (v) => setState(() => _query = v),
                  textInputAction: TextInputAction.search,
                  decoration: const InputDecoration(hintText: 'Search', border: InputBorder.none, enabledBorder: InputBorder.none, focusedBorder: InputBorder.none, filled: false, isCollapsed: true),
                ),
              ),
              if (_query.isNotEmpty)
                GestureDetector(
                  onTap: () => setState(() {
                    _search.clear();
                    _query = '';
                  }),
                  child: Icon(Icons.close_rounded, color: Ds.textTertiary, size: 19),
                ),
            ]),
          ),
          const SizedBox(height: 10),
          SingleChildScrollView(
            scrollDirection: Axis.horizontal,
            child: Row(children: [
              for (final (f, label) in [(_Filter.all, 'All'), (_Filter.unread, 'Unread'), (_Filter.people, 'People'), (_Filter.ais, 'AIs')])
                Padding(
                  padding: const EdgeInsets.only(right: 8),
                  child: GestureDetector(
                    onTap: () => setState(() => _filter = f),
                    child: AnimatedContainer(
                      duration: Ds.quick,
                      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 7),
                      decoration: BoxDecoration(
                        color: _filter == f ? Ds.iris.withValues(alpha: Ds.isLight ? 0.16 : 0.24) : Ds.glassStrong,
                        borderRadius: BorderRadius.circular(18),
                      ),
                      child: Text(label, style: Ds.caption.copyWith(fontSize: 13, color: _filter == f ? Ds.text : Ds.textSecondary, fontWeight: FontWeight.w600)),
                    ),
                  ),
                ),
            ]),
          ),
          const SizedBox(height: 6),
        ]),
      );

  Widget _row(_Entry e) {
    final hot = e.unread > 0;
    return InkWell(
      onTap: e.onTap,
      child: Padding(
        padding: const EdgeInsets.fromLTRB(Ds.gutter, 9, Ds.gutter, 9),
        child: Row(children: [
          e.avatar,
          const SizedBox(width: 14),
          Expanded(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Row(children: [
                Flexible(child: Text(e.title, maxLines: 1, overflow: TextOverflow.ellipsis, style: Ds.headline.copyWith(fontSize: 16, color: e.ended ? Ds.textSecondary : Ds.text))),
                if (e.tag != null) ...[
                  const SizedBox(width: 6),
                  Text('✦ ${e.tag}', style: Ds.caption.copyWith(fontSize: 11, color: e.ended ? Ds.textTertiary : Ds.mint, fontWeight: FontWeight.w600)),
                ],
                const SizedBox(width: 8),
                const Spacer(),
                if (e.at != null) Text(_when(e.at!), style: Ds.caption.copyWith(fontSize: 12, color: hot ? Ds.iris : Ds.textTertiary, fontWeight: hot ? FontWeight.w700 : FontWeight.w500)),
              ]),
              const SizedBox(height: 3),
              Row(children: [
                Expanded(
                  child: e.typing
                      ? Row(children: [
                          Text('typing', style: Ds.callout.copyWith(fontSize: 14, color: Ds.iris, fontWeight: FontWeight.w600)),
                          const SizedBox(width: 6),
                          AltTypingDots(color: Ds.iris, size: 5),
                        ])
                      : Text(e.subtitle, maxLines: 1, overflow: TextOverflow.ellipsis, style: Ds.callout.copyWith(fontSize: 14, color: hot ? Ds.text : Ds.textSecondary)),
                ),
                if (e.drafts > 0) ...[const SizedBox(width: 8), Pill('${e.drafts} to review', color: Ds.amber)],
                if (hot) ...[
                  const SizedBox(width: 8),
                  Container(
                    constraints: const BoxConstraints(minWidth: 22),
                    padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                    decoration: BoxDecoration(color: Ds.iris, borderRadius: BorderRadius.circular(11)),
                    child: Text('${e.unread}', textAlign: TextAlign.center, style: Ds.caption.copyWith(fontSize: 12, color: Ds.onAccent, fontWeight: FontWeight.w700)),
                  ),
                ],
              ]),
            ]),
          ),
        ]),
      ),
    );
  }
}

/// New chat: find someone by username or name.
class _NewChatSheet extends StatefulWidget {
  const _NewChatSheet();

  @override
  State<_NewChatSheet> createState() => _NewChatSheetState();
}

class _NewChatSheetState extends State<_NewChatSheet> {
  final _q = TextEditingController();
  List<ChatPerson> _found = const [];
  Timer? _debounce;
  bool _searched = false;

  @override
  void dispose() {
    _debounce?.cancel();
    _q.dispose();
    super.dispose();
  }

  void _search(String q) {
    _debounce?.cancel();
    _debounce = Timer(const Duration(milliseconds: 300), () async {
      if (q.trim().length < 2) {
        if (mounted) setState(() => _found = const []);
        return;
      }
      try {
        final found = await chatApi.people(q.trim());
        if (mounted) {
          setState(() {
            _found = found;
            _searched = true;
          });
        }
      } catch (_) {}
    });
  }

  @override
  Widget build(BuildContext context) => Padding(
        padding: EdgeInsets.only(bottom: MediaQuery.of(context).viewInsets.bottom),
        child: SafeArea(
          child: ConstrainedBox(
            constraints: BoxConstraints(maxHeight: MediaQuery.of(context).size.height * 0.75),
            child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.stretch, children: [
              Padding(
                padding: const EdgeInsets.fromLTRB(Ds.gutter, 4, Ds.gutter, 12),
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Text('New chat', style: Ds.title2),
                  const SizedBox(height: 4),
                  Text('Anyone on ALT, by their username or name.', style: Ds.callout),
                  const SizedBox(height: 14),
                  Glass(
                    padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 2),
                    child: TextField(
                      controller: _q,
                      autofocus: true,
                      onChanged: _search,
                      textInputAction: TextInputAction.search,
                      onSubmitted: (v) => v.trim().length >= 3 ? Navigator.pop(context, v.trim()) : null,
                      decoration: InputDecoration(hintText: 'Username', border: InputBorder.none, enabledBorder: InputBorder.none, focusedBorder: InputBorder.none, filled: false, prefixIcon: Icon(Icons.alternate_email_rounded, color: Ds.textTertiary)),
                    ),
                  ),
                ]),
              ),
              Flexible(
                child: ListView(shrinkWrap: true, children: [
                  for (final p in _found)
                    ListTile(
                      leading: PersonFace(name: p.name, url: p.avatarUrl, size: 44),
                      title: Text(p.name, style: Ds.bodyStrong),
                      subtitle: Text('@${p.handle}', style: Ds.caption),
                      onTap: () => Navigator.pop(context, p.handle),
                    ),
                  if (_searched && _found.isEmpty) Padding(padding: const EdgeInsets.all(Ds.gutter), child: Text('Nobody found with that name.', style: Ds.callout)),
                ]),
              ),
            ]),
          ),
        ),
      );
}

/// Like a messenger: the time today, "Yesterday", the weekday this week, else the date.
String _when(DateTime t) {
  final l = t.toLocal();
  final now = DateTime.now();
  final today = DateTime(now.year, now.month, now.day);
  final day = DateTime(l.year, l.month, l.day);
  final days = today.difference(day).inDays;
  if (days == 0) return '${l.hour.toString().padLeft(2, '0')}:${l.minute.toString().padLeft(2, '0')}';
  if (days == 1) return 'Yesterday';
  if (days < 7) return const ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'][l.weekday - 1];
  return '${l.day}/${l.month}/${l.year % 100}';
}
