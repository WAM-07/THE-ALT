import 'package:alt_account/alt_account.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:go_router/go_router.dart';

import '../../core/alt/ai_api.dart' show media;
import '../../core/alt/alt_session.dart';
import '../../core/alt/chat_api.dart';
import '../../core/theme/ds.dart';

/// The bottom bar, laid out like a messenger's (owner, 2026-12-05): Chat (people, your AIs and the AIs you rent,
/// where ALTER opens), Studio (teach, train and test your AI) and You (your profile and your AI, with Settings).
class ScaffoldWithNavBar extends StatelessWidget {
  const ScaffoldWithNavBar({super.key, required this.navigationShell});
  final StatefulNavigationShell navigationShell;

  void _go(int index) {
    HapticFeedback.selectionClick();
    navigationShell.goBranch(index, initialLocation: index == navigationShell.currentIndex);
  }

  @override
  Widget build(BuildContext context) {
    final i = navigationShell.currentIndex;
    return Scaffold(
      backgroundColor: Ds.bg,
      body: navigationShell,
      bottomNavigationBar: DecoratedBox(
        decoration: BoxDecoration(color: Ds.bgRaised, border: Border(top: BorderSide(color: Ds.hairline))),
        child: SafeArea(
          top: false,
          child: SizedBox(
            height: 68,
            child: Row(children: [
              Expanded(
                child: ValueListenableBuilder<int>(
                  valueListenable: chatUnread,
                  builder: (context, n, _) => _Tab(
                    label: 'Chat',
                    active: i == 0,
                    onTap: () => _go(0),
                    badge: n,
                    icon: (on) => Icon(on ? Icons.chat_rounded : Icons.chat_outlined, size: 23, color: on ? Ds.text : Ds.textSecondary),
                  ),
                ),
              ),
              Expanded(
                child: _Tab(
                  label: 'Studio',
                  active: i == 1,
                  onTap: () => _go(1),
                  // ALTER's own mark in the middle: the A and its sparkle, without the logo's square (owner, 2026-12-21).
                  icon: (on) => AltLogoGlyph(AltLogoKind.alter, size: 26, color: on ? Ds.text : Ds.textSecondary, accent: on ? Ds.iris : Ds.textSecondary),
                ),
              ),
              Expanded(
                child: _Tab(label: 'You', active: i == 2, onTap: () => _go(2), icon: (on) => _Me(active: on)),
              ),
            ]),
          ),
        ),
      ),
    );
  }
}

class _Tab extends StatelessWidget {
  const _Tab({required this.icon, required this.label, required this.active, required this.onTap, this.badge = 0});
  final Widget Function(bool active) icon;
  final String label;
  final bool active;
  final VoidCallback onTap;
  final int badge;

  @override
  Widget build(BuildContext context) {
    return Semantics(
      button: true,
      selected: active,
      label: badge > 0 ? '$label, $badge unread' : label,
      child: GestureDetector(
        behavior: HitTestBehavior.opaque,
        onTap: onTap,
        child: Column(mainAxisAlignment: MainAxisAlignment.center, children: [
          Stack(clipBehavior: Clip.none, children: [
            // The active tab sits in a pill, like a messenger's bottom bar.
            AnimatedContainer(
              duration: Ds.quick,
              curve: Ds.ease,
              width: 60,
              height: 32,
              alignment: Alignment.center,
              decoration: BoxDecoration(borderRadius: BorderRadius.circular(16), color: active ? Ds.iris.withValues(alpha: Ds.isLight ? 0.16 : 0.24) : Colors.transparent),
              child: icon(active),
            ),
            if (badge > 0)
              Positioned(
                right: 6,
                top: -3,
                child: Container(
                  padding: const EdgeInsets.symmetric(horizontal: 5, vertical: 1),
                  constraints: const BoxConstraints(minWidth: 19),
                  decoration: BoxDecoration(color: Ds.iris, borderRadius: BorderRadius.circular(10), border: Border.all(color: Ds.bgRaised, width: 2)),
                  child: Text(badge > 99 ? '99+' : '$badge', textAlign: TextAlign.center, style: Ds.caption.copyWith(color: Ds.onAccent, fontSize: 10.5, fontWeight: FontWeight.w700)),
                ),
              ),
          ]),
          const SizedBox(height: 4),
          Text(label, style: Ds.caption.copyWith(fontSize: 12, color: active ? Ds.text : Ds.textSecondary, fontWeight: active ? FontWeight.w700 : FontWeight.w500)),
        ]),
      ),
    );
  }
}

/// The signed-in person's picture, small, for the You tab.
class _Me extends StatelessWidget {
  const _Me({required this.active});
  final bool active;

  @override
  Widget build(BuildContext context) => ValueListenableBuilder<AltUser?>(
        valueListenable: altAccount.currentUser,
        builder: (context, user, _) {
          final picture = user?.avatarFor(AltPlatform.alter);
          final url = picture == null ? null : media(picture);
          final initial = Center(
            child: Text((user?.displayName.isNotEmpty ?? false) ? user!.displayName[0].toUpperCase() : '·', style: Ds.caption.copyWith(color: Ds.text, fontWeight: FontWeight.w700)),
          );
          return Container(
            width: 26,
            height: 26,
            padding: const EdgeInsets.all(1.5),
            decoration: BoxDecoration(shape: BoxShape.circle, border: Border.all(color: active ? Ds.text : Ds.textTertiary, width: 1.5)),
            child: ClipOval(
              child: ColoredBox(
                color: Ds.glassStrong,
                child: url == null ? initial : Image.network(url, fit: BoxFit.cover, width: 23, height: 23, errorBuilder: (_, __, ___) => initial),
              ),
            ),
          );
        },
      );
}
