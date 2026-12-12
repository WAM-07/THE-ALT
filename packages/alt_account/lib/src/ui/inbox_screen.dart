import 'dart:async';

import 'package:flutter/material.dart';

import '../errors.dart';
import '../inbox.dart';
import '../links.dart';
import '../updates.dart';
import 'update_banner.dart';

/// The ALT inbox, shared by ALTER and ALTERA (ALTAR has the same on the web). It opens on this app's notifications;
/// the switch at the top right shows every ALT app's, and switches back (owner, 2026-12-12). An app update closed
/// at the top of the screen waits here, first.
class AltInboxScreen extends StatefulWidget {
  const AltInboxScreen({super.key, required this.inbox, this.onOpen, this.updater, this.all = false});

  final AltInbox inbox;

  /// Called when a notification with a link is tapped (each app decides how to open it).
  final void Function(AltNotification notification)? onOpen;

  /// Shows an update offer that was closed at the top of the screen.
  final AltUpdater? updater;

  /// Opens on every ALT app's notifications.
  final bool all;

  @override
  State<AltInboxScreen> createState() => _AltInboxScreenState();
}

/// What a notification's platform is called in the list ("ALT" for the account itself).
String altNotificationSource(AltNotification n) => switch (n.platform) {
      'alter' || 'altera' || 'altar' => n.platform.toUpperCase(),
      _ => 'ALT',
    };

class _AltInboxScreenState extends State<AltInboxScreen> {
  List<AltNotification>? _items;
  String? _error;
  bool _loadingMore = false;
  bool _end = false;
  late bool _all = widget.all || widget.inbox.app == null;
  StreamSubscription<AltNotification>? _live;

  String get _appName => widget.inbox.client.platform.label;

  @override
  void initState() {
    super.initState();
    _load();
    _live = widget.inbox.incoming.listen((n) {
      if (!n.isMessage && (_all || widget.inbox.isHere(n)) && mounted) setState(() => _items = [n, ...?_items]);
    });
  }

  @override
  void dispose() {
    _live?.cancel();
    super.dispose();
  }

  Future<void> _load() async {
    final all = _all;
    try {
      final items = await widget.inbox.list(all: all);
      if (!mounted || all != _all) return;
      setState(() {
        _items = items;
        _error = null;
        _end = items.length < 30;
      });
    } on AltApiException catch (e) {
      if (mounted) setState(() => _error = e.message);
    } catch (_) {
      if (mounted) setState(() => _error = 'Could not reach ALT.');
    }
  }

  void _switch() {
    setState(() {
      _all = !_all;
      _items = null;
      _error = null;
      _end = false;
    });
    _load();
  }

  Future<void> _more() async {
    if (_loadingMore || _end || _items == null || _items!.isEmpty) return;
    setState(() => _loadingMore = true);
    try {
      final older = await widget.inbox.list(before: _items!.last.createdAt, all: _all);
      if (!mounted) return;
      setState(() {
        _items = [..._items!, ...older];
        _end = older.length < 30;
      });
    } catch (_) {
    } finally {
      if (mounted) setState(() => _loadingMore = false);
    }
  }

  Future<void> _tap(AltNotification n) async {
    if (!n.read) {
      try {
        await widget.inbox.markRead(n.id);
      } catch (_) {}
      if (!mounted) return;
      setState(() => _items = _items!.map((x) => x.id == n.id ? x.markedRead() : x).toList());
    }
    widget.onOpen?.call(n);
  }

  /// Module 2: mute categories in the inbox or on the phone, and choose an e-mail digest.
  Future<void> _settings(BuildContext context) async {
    Map<String, dynamic> s;
    try {
      s = await widget.inbox.settings();
    } on AltApiException catch (e) {
      if (context.mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.message)));
      return;
    }
    if (!context.mounted) return;
    const names = {'ai': 'Your AIs', 'moderation': 'Moderation', 'social': 'Likes, comments and follows', 'transaction': 'Sales, rentals and payments'};
    final cats = (s['categories'] as List).map((e) => Map<String, dynamic>.from(e as Map)).toList();
    var digest = s['digest'] as String;
    await showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      useRootNavigator: true,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setSheet) {
          Future<void> save() async {
            try {
              await widget.inbox.saveSettings(
                muted: [for (final c in cats) if (c['inbox'] != true) c['category'] as String],
                pushMuted: [for (final c in cats) if (c['push'] != true) c['category'] as String],
                digest: digest,
              );
            } on AltApiException catch (e) {
              if (ctx.mounted) ScaffoldMessenger.of(ctx).showSnackBar(SnackBar(content: Text(e.message)));
            }
          }

          return SafeArea(
            child: SingleChildScrollView(
              padding: const EdgeInsets.fromLTRB(20, 16, 20, 16),
              child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text('What you hear about', style: Theme.of(ctx).textTheme.titleLarge),
                const SizedBox(height: 4),
                Text('Security and ALT notices always come through.', style: Theme.of(ctx).textTheme.bodySmall),
                for (final c in cats) ...[
                  const SizedBox(height: 12),
                  Text(names[c['category']] ?? c['category'] as String, style: Theme.of(ctx).textTheme.titleSmall),
                  SwitchListTile(contentPadding: EdgeInsets.zero, dense: true, title: const Text('In the inbox'), value: c['inbox'] == true, onChanged: (v) {
                    setSheet(() => c['inbox'] = v);
                    save();
                  }),
                  SwitchListTile(contentPadding: EdgeInsets.zero, dense: true, title: const Text('On my phone'), value: c['push'] == true, onChanged: (v) {
                    setSheet(() => c['push'] = v);
                    save();
                  }),
                ],
                const SizedBox(height: 12),
                Text('E-mail digest of what you have not read', style: Theme.of(ctx).textTheme.titleSmall),
                const SizedBox(height: 8),
                SegmentedButton<String>(
                  segments: const [ButtonSegment(value: 'off', label: Text('Off')), ButtonSegment(value: 'daily', label: Text('Daily')), ButtonSegment(value: 'weekly', label: Text('Weekly'))],
                  selected: {digest},
                  onSelectionChanged: (v) {
                    setSheet(() => digest = v.first);
                    save();
                  },
                ),
              ]),
            ),
          );
        },
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final switchable = widget.inbox.app != null;
    final updater = widget.updater;
    return Scaffold(
      appBar: AppBar(
        titleSpacing: 0,
        title: AltInboxTitle(switchable ? (_all ? 'Every ALT app' : _appName) : null),
        actions: [
          if (switchable)
            Padding(
              padding: const EdgeInsets.only(right: 2),
              child: AltInboxSwitch(
                label: _all ? _appName : 'ALT',
                tooltip: _all ? 'Show $_appName notifications' : 'Show notifications from every ALT app',
                count: _all ? widget.inbox.unread : widget.inbox.allUnread,
                onPressed: _switch,
              ),
            ),
          PopupMenuButton<String>(
            tooltip: 'More',
            onSelected: (v) async {
              if (v == 'settings') return _settings(context);
              await widget.inbox.markAllRead(all: _all).catchError((_) {});
              if (mounted) setState(() => _items = _items?.map((x) => x.markedRead()).toList());
            },
            itemBuilder: (_) => [
              PopupMenuItem(value: 'read', child: Text(_all || !switchable ? 'Mark all read' : 'Mark $_appName’s read')),
              const PopupMenuItem(value: 'settings', child: Text('What you hear about')),
            ],
          ),
        ],
      ),
      body: RefreshIndicator(
        onRefresh: _load,
        child: NotificationListener<ScrollNotification>(
          onNotification: (s) {
            if (s.metrics.pixels > s.metrics.maxScrollExtent - 200) _more();
            return false;
          },
          child: CustomScrollView(
            physics: const AlwaysScrollableScrollPhysics(),
            slivers: [
              if (updater != null)
                SliverToBoxAdapter(
                  child: ValueListenableBuilder<AltUpdateState>(
                    valueListenable: updater.state,
                    builder: (context, s, _) => s.hidden && s.phase != AltUpdatePhase.none
                        ? Padding(padding: const EdgeInsets.fromLTRB(16, 8, 16, 2), child: AltUpdateCard(updater: updater, state: s, appName: _appName))
                        : const SizedBox.shrink(),
                  ),
                ),
              if (_items == null)
                SliverToBoxAdapter(
                  child: Padding(
                    padding: const EdgeInsets.all(32),
                    child: Center(child: _error != null ? Text(_error!) : const CircularProgressIndicator()),
                  ),
                )
              else if (_items!.isEmpty)
                SliverToBoxAdapter(
                  child: Padding(
                    padding: const EdgeInsets.all(48),
                    child: Center(
                      child: Text(
                        _all ? 'Nothing here yet.\nSecurity alerts and news about your AIs, from every ALT app, appear here.' : 'Nothing from $_appName yet.\nSecurity alerts and news from $_appName appear here; the switch at the top shows every ALT app.',
                        textAlign: TextAlign.center,
                      ),
                    ),
                  ),
                )
              else
                SliverPadding(
                  padding: const EdgeInsets.fromLTRB(16, 8, 16, 32),
                  sliver: SliverList.builder(
                    itemCount: _items!.length + (_loadingMore ? 1 : 0),
                    itemBuilder: (context, i) {
                      if (i == _items!.length) return const Padding(padding: EdgeInsets.all(16), child: Center(child: CircularProgressIndicator()));
                      final n = _items![i];
                      return Padding(padding: const EdgeInsets.only(bottom: 10), child: AltNotificationTile(n, onTap: () => _tap(n)));
                    },
                  ),
                ),
            ],
          ),
        ),
      ),
    );
  }
}

/// "Notifications", with which list is showing under it ("ALTER", or "Every ALT app"), so the switch beside it fits.
class AltInboxTitle extends StatelessWidget {
  const AltInboxTitle(this.showing, {super.key});

  final String? showing;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.start, children: [
      const Text('Notifications', maxLines: 1, overflow: TextOverflow.ellipsis),
      if (showing != null)
        Text(showing!, maxLines: 1, overflow: TextOverflow.ellipsis, style: theme.textTheme.labelMedium?.copyWith(color: theme.colorScheme.onSurfaceVariant)),
    ]);
  }
}

/// The switch at the top right of the notifications: to every ALT app's, or back to this app's, with the
/// other list's unread count. On narrow phones it shows the name alone ("ALT", "ALTER").
class AltInboxSwitch extends StatelessWidget {
  const AltInboxSwitch({super.key, required this.label, required this.tooltip, required this.count, required this.onPressed});

  final String label;
  final String tooltip;
  final ValueNotifier<int> count;
  final VoidCallback onPressed;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return Tooltip(
      message: tooltip,
      child: ValueListenableBuilder<int>(
        valueListenable: count,
        builder: (context, n, _) => Badge(
          isLabelVisible: n > 0,
          label: Text(n > 99 ? '99+' : '$n'),
          offset: const Offset(4, -4),
          child: OutlinedButton.icon(
            onPressed: onPressed,
            icon: const Icon(Icons.swap_horiz_rounded, size: 18),
            label: Text(MediaQuery.sizeOf(context).width < 380 ? label : '$label notifications', maxLines: 1, overflow: TextOverflow.ellipsis),
            style: OutlinedButton.styleFrom(
              visualDensity: VisualDensity.compact,
              padding: const EdgeInsets.symmetric(horizontal: 10),
              textStyle: Theme.of(context).textTheme.labelMedium?.copyWith(fontWeight: FontWeight.w700),
              foregroundColor: scheme.onSurface,
              side: BorderSide(color: scheme.outlineVariant),
            ),
          ),
        ),
      ),
    );
  }
}

/// One notification in a list: what happened, where (ALTER, ALTERA, ALTAR or ALT itself) and when; a staff
/// decision also says it can be appealed. ALTERA shows these among its own activity.
class AltNotificationTile extends StatelessWidget {
  const AltNotificationTile(this.n, {super.key, required this.onTap, this.flat = false});

  final AltNotification n;
  final VoidCallback onTap;

  /// A plain row (for lists with dividers) instead of a card.
  final bool flat;

  static IconData _icon(String category) => switch (category) {
        'security' => Icons.shield_outlined,
        'ai' => Icons.psychology_alt_outlined,
        'transaction' => Icons.token_outlined,
        'moderation' => Icons.report_gmailerrorred_outlined,
        'social' => Icons.people_outline,
        _ => Icons.campaign_outlined,
      };

  static String _ago(DateTime t) {
    final d = DateTime.now().difference(t);
    if (d.inMinutes < 1) return 'now';
    if (d.inHours < 1) return '${d.inMinutes}m';
    if (d.inDays < 1) return '${d.inHours}h';
    return '${d.inDays}d';
  }

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final tile = ListTile(
      contentPadding: const EdgeInsets.fromLTRB(14, 8, 14, 8),
      onTap: onTap,
      leading: CircleAvatar(
        backgroundColor: (n.category == 'security' || n.category == 'moderation' ? scheme.errorContainer : scheme.primaryContainer),
        child: Icon(_icon(n.category), size: 20),
      ),
      title: Text(n.title, style: TextStyle(fontWeight: n.read ? FontWeight.normal : FontWeight.w700)),
      subtitle: Text([if (n.body != null) n.body!, '${altNotificationSource(n)} · ${_ago(n.createdAt)}'].join('\n')),
      isThreeLine: n.body != null,
      trailing: n.read ? (n.link == null ? null : Icon(Icons.chevron_right, color: scheme.onSurfaceVariant)) : Icon(Icons.circle, size: 10, color: scheme.primary),
    );
    // A staff decision: say plainly that it can be appealed, with the button to do it.
    final appeal = AltLink.parse(n.link)?.appealOf;
    final body = appeal == null
        ? tile
        : Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                tile,
                Padding(
                  padding: const EdgeInsets.fromLTRB(68, 0, 14, 10),
                  child: Align(
                    alignment: Alignment.centerLeft,
                    child: OutlinedButton.icon(onPressed: onTap, icon: const Icon(Icons.gavel_outlined, size: 18), label: const Text('Think this is a mistake? Appeal')),
                  ),
                ),
              ],
            );
    return flat ? body : Card(margin: EdgeInsets.zero, clipBehavior: Clip.antiAlias, child: body);
  }
}

/// A bell with this app's unread count (and an update waiting in the notifications), for app bars.
class AltInboxButton extends StatelessWidget {
  const AltInboxButton({super.key, required this.inbox, required this.onPressed, this.color});

  final AltInbox inbox;
  final VoidCallback onPressed;
  final Color? color;

  @override
  Widget build(BuildContext context) {
    return ValueListenableBuilder<int>(
      valueListenable: inbox.badge,
      builder: (context, n, _) => IconButton(
        tooltip: 'Notifications',
        onPressed: onPressed,
        icon: Badge(
          isLabelVisible: n > 0,
          label: Text(n > 99 ? '99+' : '$n'),
          child: Icon(Icons.notifications_outlined, color: color),
        ),
      ),
    );
  }
}
