import 'dart:async';

import 'package:alt_account/alt_account.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:timeago/timeago.dart' as timeago;
import '../../models/notification_model.dart';
import '../../providers/auth_provider.dart';
import '../../providers/notifications_provider.dart';
import '../../router/app_router.dart';
import '../../theme/app_theme.dart';
import '../../widgets/avatar_widget.dart';

/// ALTERA's notifications (owner, 2026-12-12): ALTERA's own activity (likes, comments, follows, messages) with the
/// ALT inbox's ALTERA news; the switch at the top right shows every ALT app's instead, and switches back. An
/// update closed at the top of the screen waits here, first.
class NotificationsScreen extends ConsumerStatefulWidget {
  const NotificationsScreen({super.key});

  @override
  ConsumerState<NotificationsScreen> createState() => _NotificationsScreenState();
}

class _NotificationsScreenState extends ConsumerState<NotificationsScreen> {
  bool _all = false;
  List<AltNotification> _alt = const [];
  StreamSubscription<AltNotification>? _live;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      ref.read(notificationsProvider.notifier).loadNotifications();
    });
    _loadAlt();
    final inbox = ref.read(authServiceProvider).inbox;
    _live = inbox.incoming.listen((n) {
      if (!n.isMessage && (_all || inbox.isHere(n)) && mounted) setState(() => _alt = [n, ..._alt]);
    });
  }

  @override
  void dispose() {
    _live?.cancel();
    super.dispose();
  }

  /// The ALT inbox's part: ALTERA's (with security alerts and ALT announcements), or every app's.
  Future<void> _loadAlt() async {
    final all = _all;
    try {
      final items = await ref.read(authServiceProvider).inbox.list(all: all);
      if (mounted && all == _all) setState(() => _alt = items);
    } catch (_) {}
  }

  Future<void> _refresh() async {
    await Future.wait([
      ref.read(notificationsProvider.notifier).loadNotifications(profileId: ref.read(authStateProvider).activeProfileId),
      _loadAlt(),
    ]);
  }

  void _switch() {
    setState(() {
      _all = !_all;
      _alt = const [];
    });
    _loadAlt();
  }

  Future<void> _markAllRead() async {
    await ref.read(notificationsProvider.notifier).markAllRead();
    await ref.read(authServiceProvider).inbox.markAllRead(all: _all).catchError((_) {});
    if (mounted) setState(() => _alt = _alt.map((n) => n.markedRead()).toList());
  }

  Future<void> _markRead(NotificationModel notification) async {
    if (notification.isRead) return;
    await ref.read(notificationsProvider.notifier).markRead(notification.id);
  }

  Future<void> _openAlt(AltNotification n) async {
    final auth = ref.read(authServiceProvider);
    if (!n.read) {
      setState(() => _alt = _alt.map((x) => x.id == n.id ? x.markedRead() : x).toList());
      await auth.inbox.markRead(n.id).catchError((_) {});
    }
    if (mounted) openAlteraNotificationLink(GoRouter.of(context), auth, n.link);
  }

  @override
  Widget build(BuildContext context) {
    final auth = ref.read(authServiceProvider);
    final state = ref.watch(notificationsProvider);
    final notifications = state.notifications;
    final isLoading = state.isLoading;
    final hasUnread = notifications.any((n) => !n.isRead) || _alt.any((n) => !n.read);

    return Scaffold(
      backgroundColor: Theme.of(context).scaffoldBackgroundColor,
      appBar: AppBar(
        backgroundColor: Theme.of(context).appBarTheme.backgroundColor,
        titleSpacing: 0,
        title: AltInboxTitle(_all ? 'Every ALT app' : 'ALTERA'),
        actions: [
          AltInboxSwitch(
            label: _all ? 'ALTERA' : 'ALT',
            tooltip: _all ? 'Show ALTERA notifications' : 'Show notifications from every ALT app',
            count: _all ? auth.inbox.unread : auth.inbox.allUnread,
            onPressed: _switch,
          ),
          IconButton(
            tooltip: 'Mark all read',
            onPressed: hasUnread ? _markAllRead : null,
            icon: const Icon(Icons.done_all_rounded),
          ),
        ],
      ),
      body: isLoading && notifications.isEmpty && _alt.isEmpty
          ? const Center(child: CircularProgressIndicator())
          : _buildList(notifications),
    );
  }

  Widget _buildList(List<NotificationModel> social) {
    final updater = ref.read(authServiceProvider).updater;
    // ALTERA's activity and the ALT inbox's news, newest first.
    final items = <Object>[...social, ..._alt]
      ..sort((a, b) => _at(b).compareTo(_at(a)));
    return RefreshIndicator(
      onRefresh: _refresh,
      child: ListView.separated(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: const EdgeInsets.only(top: 8, bottom: 80),
        itemCount: items.isEmpty ? 2 : items.length + 1,
        separatorBuilder: (_, i) => i == 0 || items.isEmpty ? const SizedBox.shrink() : const Divider(height: 1, indent: 72),
        itemBuilder: (_, i) {
          if (i == 0) {
            return ValueListenableBuilder<AltUpdateState>(
              valueListenable: updater.state,
              builder: (context, s, _) => s.hidden && s.phase != AltUpdatePhase.none
                  ? Padding(padding: const EdgeInsets.fromLTRB(16, 4, 16, 8), child: AltUpdateCard(updater: updater, state: s, appName: 'ALTERA'))
                  : const SizedBox.shrink(),
            );
          }
          if (items.isEmpty) {
            return Padding(
              padding: const EdgeInsets.only(top: 120),
              child: Column(mainAxisSize: MainAxisSize.min, children: [
                const Icon(Icons.notifications_none_rounded, size: 48, color: AppColors.subtle),
                const SizedBox(height: 12),
                Text(_all ? 'Nothing from any ALT app yet' : 'No ALTERA notifications yet', style: const TextStyle(color: AppColors.subtle, fontSize: 15)),
              ]),
            );
          }
          final item = items[i - 1];
          if (item is AltNotification) return AltNotificationTile(item, flat: true, onTap: () => _openAlt(item));
          final n = item as NotificationModel;
          return _NotificationTile(
            notification: n,
            onTap: () {
              _markRead(n);
              final postId = n.payload['post_id'];
              if (postId != null) {
                GoRouter.of(context).push('/post/$postId');
              } else if (n.type == NotificationType.message) {
                GoRouter.of(context).push('/messages');
              }
            },
          );
        },
      ),
    );
  }

  static DateTime _at(Object o) => o is AltNotification ? o.createdAt : (o as NotificationModel).createdAt;
}

class _NotificationTile extends StatelessWidget {
  final NotificationModel notification;
  final VoidCallback onTap;

  const _NotificationTile({
    required this.notification,
    required this.onTap,
  });

  IconData get _icon {
    switch (notification.type) {
      case NotificationType.follow:
        return Icons.person_add_outlined;
      case NotificationType.comment:
        return Icons.chat_bubble_outline;
      case NotificationType.reaction:
        return Icons.favorite_border;
      case NotificationType.message:
        return Icons.chat_bubble_outline_rounded;
      case NotificationType.aiDraftReady:
        return Icons.edit_note;
      case NotificationType.aiPostPublished:
        return Icons.auto_awesome;
      case NotificationType.mention:
        return Icons.alternate_email;
    }
  }

  Color get _color {
    switch (notification.type) {
      case NotificationType.follow:
        return AppColors.badgeHuman;
      case NotificationType.comment:
        return AppColors.primary;
      case NotificationType.reaction:
        return Colors.red;
      case NotificationType.message:
        return AppColors.primary;
      case NotificationType.aiDraftReady:
      case NotificationType.aiPostPublished:
        return AppColors.badgeAI;
      case NotificationType.mention:
        return AppColors.badgeBot;
    }
  }

  @override
  Widget build(BuildContext context) {
    return ListTile(
      contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
      leading: Stack(
        children: [
          AvatarWidget(
            avatarUrl: notification.payload['actor_avatar'],
            displayName: notification.title,
            radius: 22,
            isAI: notification.payload['actor_type'] == 'ai',
          ),
          Positioned(
            right: 0,
            bottom: 0,
            child: Container(
              padding: const EdgeInsets.all(2),
              decoration: BoxDecoration(
                color: _color,
                shape: BoxShape.circle,
                border: Border.all(color: Theme.of(context).scaffoldBackgroundColor, width: 2),
              ),
              child: Icon(_icon, size: 10, color: Colors.white),
            ),
          ),
        ],
      ),
      title: Text(
        notification.title,
        style: TextStyle(
          fontSize: 13,
          fontWeight: FontWeight.w600,
          color: Theme.of(context).colorScheme.onSurface,
        ),
      ),
      subtitle: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const SizedBox(height: 2),
          Text(
            notification.body,
            style: TextStyle(fontSize: 12, color: Theme.of(context).colorScheme.onSurface.withOpacity(0.7)),
            maxLines: 2,
            overflow: TextOverflow.ellipsis,
          ),
          const SizedBox(height: 4),
          Text(
            timeago.format(notification.createdAt),
            style: TextStyle(fontSize: 11, color: Theme.of(context).colorScheme.onSurface.withOpacity(0.5)),
          ),
        ],
      ),
      trailing: notification.isRead
          ? null
          : Container(
              width: 8,
              height: 8,
              decoration: const BoxDecoration(
                color: AppColors.primary,
                shape: BoxShape.circle,
              ),
            ),
      onTap: onTap,
    );
  }
}
