import 'dart:async';

import 'package:flutter/material.dart';

import '../errors.dart';
import '../inbox.dart';
import '../links.dart';

/// The ALT inbox: one list of notifications shared by ALTER, ALTAR and ALTERA.
class AltInboxScreen extends StatefulWidget {
  const AltInboxScreen({super.key, required this.inbox, this.onOpen});

  final AltInbox inbox;

  /// Called when a notification with a link is tapped (each app decides how to open it).
  final void Function(AltNotification notification)? onOpen;

  @override
  State<AltInboxScreen> createState() => _AltInboxScreenState();
}

class _AltInboxScreenState extends State<AltInboxScreen> {
  List<AltNotification>? _items;
  String? _error;
  bool _loadingMore = false;
  bool _end = false;
  StreamSubscription<AltNotification>? _live;

  @override
  void initState() {
    super.initState();
    _load();
    _live = widget.inbox.incoming.listen((n) {
      if (mounted) setState(() => _items = [n, ...?_items]);
    });
  }

  @override
  void dispose() {
    _live?.cancel();
    super.dispose();
  }

  Future<void> _load() async {
    try {
      final items = await widget.inbox.list();
      if (!mounted) return;
      setState(() {
        _items = items;
        _error = null;
        _end = items.length < 30;
      });
    } on AltApiException catch (e) {
      if (mounted) setState(() => _error = e.message);
    }
  }

  Future<void> _more() async {
    if (_loadingMore || _end || _items == null || _items!.isEmpty) return;
    setState(() => _loadingMore = true);
    try {
      final older = await widget.inbox.list(before: _items!.last.createdAt);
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
    final scheme = Theme.of(context).colorScheme;
    return Scaffold(
      appBar: AppBar(
        title: const Text('ALT inbox'),
        actions: [
          IconButton(tooltip: 'What you hear about', icon: const Icon(Icons.tune_rounded), onPressed: () => _settings(context)),
          TextButton(
            onPressed: () async {
              await widget.inbox.markAllRead();
              setState(() => _items = _items?.map((x) => x.markedRead()).toList());
            },
            child: const Text('Mark all read'),
          ),
        ],
      ),
      body: RefreshIndicator(
        onRefresh: _load,
        child: _items == null
            ? ListView(children: [
                Padding(
                  padding: const EdgeInsets.all(32),
                  child: Center(child: _error != null ? Text(_error!) : const CircularProgressIndicator()),
                ),
              ])
            : _items!.isEmpty
                ? ListView(children: const [
                    Padding(padding: EdgeInsets.all(48), child: Center(child: Text('Nothing here yet.\nSecurity alerts and news about your AI appear here.', textAlign: TextAlign.center))),
                  ])
                : NotificationListener<ScrollNotification>(
                    onNotification: (s) {
                      if (s.metrics.pixels > s.metrics.maxScrollExtent - 200) _more();
                      return false;
                    },
                    child: ListView.builder(
                      padding: const EdgeInsets.fromLTRB(16, 8, 16, 32),
                      itemCount: _items!.length + (_loadingMore ? 1 : 0),
                      itemBuilder: (context, i) {
                        if (i == _items!.length) return const Padding(padding: EdgeInsets.all(16), child: Center(child: CircularProgressIndicator()));
                        final n = _items![i];
                        final tile = ListTile(
                          contentPadding: const EdgeInsets.fromLTRB(14, 8, 14, 8),
                          onTap: () => _tap(n),
                          leading: CircleAvatar(
                            backgroundColor: (n.category == 'security' || n.category == 'moderation' ? scheme.errorContainer : scheme.primaryContainer),
                            child: Icon(_icon(n.category), size: 20),
                          ),
                          title: Text(n.title, style: TextStyle(fontWeight: n.read ? FontWeight.normal : FontWeight.w700)),
                          subtitle: Text([if (n.body != null) n.body!, '${n.platform.toUpperCase()} · ${_ago(n.createdAt)}'].join('\n')),
                          isThreeLine: n.body != null,
                          trailing: n.read
                              ? (n.link == null ? null : Icon(Icons.chevron_right, color: scheme.onSurfaceVariant))
                              : Icon(Icons.circle, size: 10, color: scheme.primary),
                        );
                        // A staff decision: say plainly that it can be appealed, with the button to do it.
                        final appeal = AltLink.parse(n.link)?.appealOf;
                        return Padding(
                          padding: const EdgeInsets.only(bottom: 10),
                          child: Card(
                            margin: EdgeInsets.zero,
                            clipBehavior: Clip.antiAlias,
                            child: appeal == null
                                ? tile
                                : Column(
                                    crossAxisAlignment: CrossAxisAlignment.stretch,
                                    children: [
                                      tile,
                                      Padding(
                                        padding: const EdgeInsets.fromLTRB(68, 0, 14, 10),
                                        child: Align(
                                          alignment: Alignment.centerLeft,
                                          child: OutlinedButton.icon(
                                            onPressed: () => _tap(n),
                                            icon: const Icon(Icons.gavel_outlined, size: 18),
                                            label: const Text('Think this is a mistake? Appeal'),
                                          ),
                                        ),
                                      ),
                                    ],
                                  ),
                          ),
                        );
                      },
                    ),
                  ),
      ),
    );
  }
}

/// A bell with the unread count, for app bars.
class AltInboxButton extends StatelessWidget {
  const AltInboxButton({super.key, required this.inbox, required this.onPressed, this.color});

  final AltInbox inbox;
  final VoidCallback onPressed;
  final Color? color;

  @override
  Widget build(BuildContext context) {
    return ValueListenableBuilder<int>(
      valueListenable: inbox.unread,
      builder: (context, n, _) => IconButton(
        tooltip: 'ALT inbox',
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
