import 'package:alt_account/alt_account.dart';
import 'dart:ui';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../providers/messaging_provider.dart';
import '../../providers/notifications_provider.dart';
import '../../theme/app_theme.dart';

class HomeShell extends ConsumerWidget {
  final Widget child;

  const HomeShell({super.key, required this.child});

  int _locationToIndex(String location) {
    if (location.startsWith('/feed')) return 0;
    if (location.startsWith('/explore')) return 1;
    if (location.startsWith('/compose')) return 2;
    if (location.startsWith('/messages')) return 3;
    if (location.startsWith('/profile')) return 4;
    return 0;
  }

  void _onTap(BuildContext context, int index) {
    switch (index) {
      case 0: context.go('/feed'); break;
      case 1: context.go('/explore'); break;
      case 2: context.push('/compose'); break;
      case 3: context.go('/messages'); break;
      case 4: context.go('/profile'); break;
    }
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final location = GoRouterState.of(context).matchedLocation;
    final selectedIndex = _locationToIndex(location);
    final displayIndex = selectedIndex == 2 ? 0 : selectedIndex;
    final inboxUnread = ref.watch(messagingProvider).totalUnreadCount;
    ref.watch(notificationsProvider);

    // While the keyboard is open the frosted bar steps aside, so it never sits over what is being typed.
    final keyboardOpen = MediaQuery.viewInsetsOf(context).bottom > 0;

    return Scaffold(
      extendBody: true,
      body: child,
      // The bar rises in a wave in the middle to hold ALTERA's mark (owner, 2026-12-21). Beside the wave the strip
      // above the bar is empty, so what is behind it can still be seen and tapped.
      bottomNavigationBar: keyboardOpen ? null : SizedBox(
        height: 85 + _WaveBar.rise,
        child: Stack(
          children: [
            Positioned.fill(
              child: ClipPath(
                clipper: const _WaveBar(),
                child: BackdropFilter(
                  filter: ImageFilter.blur(sigmaX: 15, sigmaY: 15),
                  child: CustomPaint(
                    foregroundPainter: _WaveEdge((Theme.of(context).brightness == Brightness.dark
                            ? Colors.white : Colors.black).withOpacity(0.08)),
                    child: ColoredBox(color: Theme.of(context).cardColor.withOpacity(0.8)),
                  ),
                ),
              ),
            ),
            Positioned.fill(
              top: _WaveBar.rise,
              child: SafeArea(
                top: false,
                child: Row(
                  mainAxisAlignment: MainAxisAlignment.spaceAround,
                  children: [
                    _NavItem(
                      icon: Icons.home_outlined,
                      activeIcon: Icons.home_rounded,
                      label: 'Feed',
                      isSelected: displayIndex == 0,
                      onTap: () => _onTap(context, 0),
                    ),
                    _NavItem(
                      icon: Icons.explore_outlined,
                      activeIcon: Icons.explore,
                      label: 'Explore',
                      isSelected: displayIndex == 1,
                      onTap: () => _onTap(context, 1),
                    ),
                    const SizedBox(width: 56),
                    _NavItem(
                      icon: Icons.chat_bubble_outline_rounded,
                      activeIcon: Icons.chat_bubble_rounded,
                      label: 'Inbox',
                      isSelected: displayIndex == 3,
                      badgeCount: inboxUnread,
                      onTap: () => _onTap(context, 3),
                    ),
                    _NavItem(
                      icon: Icons.person_outline_rounded,
                      activeIcon: Icons.person_rounded,
                      label: 'Profile',
                      isSelected: displayIndex == 4,
                      onTap: () => _onTap(context, 4),
                    ),
                  ],
                ),
              ),
            ),
            // The mark sits in the crest of the wave.
            Align(
              alignment: Alignment.topCenter,
              child: Padding(
                padding: const EdgeInsets.only(top: 4),
                child: _ComposeButton(onTap: () => _onTap(context, 2)),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _NavItem extends StatelessWidget {
  final IconData icon;
  final IconData activeIcon;
  final String label;
  final bool isSelected;
  final int badgeCount;
  final VoidCallback onTap;

  const _NavItem({
    required this.icon,
    required this.activeIcon,
    required this.label,
    required this.isSelected,
    this.badgeCount = 0,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTap: onTap,
      behavior: HitTestBehavior.opaque,
      child: SizedBox(
        width: 56,
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Stack(
              clipBehavior: Clip.none,
              children: [
                AnimatedSwitcher(
                  duration: const Duration(milliseconds: 200),
                  child: Icon(
                    isSelected ? activeIcon : icon,
                    key: ValueKey(isSelected),
                    size: 26,
                    color: isSelected
                        ? AppColors.primary
                        : Theme.of(context)
                            .colorScheme
                            .onSurface
                            .withOpacity(0.4),
                  ),
                ),
                if (badgeCount > 0)
                  Positioned(
                    right: -10,
                    top: -6,
                    child: Container(
                      constraints: const BoxConstraints(
                        minWidth: 18,
                        minHeight: 18,
                      ),
                      padding: const EdgeInsets.symmetric(
                        horizontal: 5,
                        vertical: 2,
                      ),
                      decoration: BoxDecoration(
                        color: Colors.redAccent,
                        borderRadius: BorderRadius.circular(999),
                        border: Border.all(
                          color: Theme.of(context).cardColor,
                          width: 1.5,
                        ),
                      ),
                      alignment: Alignment.center,
                      child: Text(
                        badgeCount > 4 ? '4+' : '$badgeCount',
                        style: const TextStyle(
                          color: Colors.white,
                          fontSize: 10,
                          fontWeight: FontWeight.w800,
                        ),
                      ),
                    ),
                  ),
              ],
            ),
            const SizedBox(height: 3),
            Text(
              label,
              style: TextStyle(
                fontSize: 10,
                fontWeight: isSelected ? FontWeight.w600 : FontWeight.w400,
                color: isSelected 
                    ? AppColors.primary 
                    : Theme.of(context).colorScheme.onSurface.withOpacity(0.4),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _ComposeButton extends StatelessWidget {
  final VoidCallback onTap;

  const _ComposeButton({required this.onTap});

  // ALTERA's own mark, the A and its three dots without the logo's arcs or a tile behind it (owner, 2026-12-21).
  @override
  Widget build(BuildContext context) {
    return Semantics(
      button: true,
      label: 'New post',
      child: Tooltip(
        message: 'New post',
        child: GestureDetector(
          behavior: HitTestBehavior.opaque,
          onTap: onTap,
          child: SizedBox(
            width: 64,
            height: 52,
            child: Center(
              child: AltLogoGlyph(AltLogoKind.altera, size: 38, color: AppColors.primary),
            ),
          ),
        ),
      ),
    );
  }
}

/// The bar's outline: flat, with one smooth wave rising [rise] in the middle, [halfWidth] each side of the centre.
class _WaveBar extends CustomClipper<Path> {
  const _WaveBar();

  static const double rise = 22;
  static const double halfWidth = 66;

  static Path outline(Size size, {bool close = true}) {
    final c = size.width / 2;
    const r = rise, w = halfWidth;
    final p = Path()
      ..moveTo(0, r)
      ..lineTo(c - w, r)
      ..cubicTo(c - w * 0.5, r, c - w * 0.55, 0, c, 0)
      ..cubicTo(c + w * 0.55, 0, c + w * 0.5, r, c + w, r)
      ..lineTo(size.width, r);
    if (close) {
      p
        ..lineTo(size.width, size.height)
        ..lineTo(0, size.height)
        ..close();
    }
    return p;
  }

  @override
  Path getClip(Size size) => outline(size);

  @override
  bool shouldReclip(_WaveBar oldClipper) => false;
}

/// The hairline along the top of the wave, where the flat bar had its top border.
class _WaveEdge extends CustomPainter {
  _WaveEdge(this.color);
  final Color color;

  @override
  void paint(Canvas canvas, Size size) => canvas.drawPath(
        _WaveBar.outline(size, close: false),
        Paint()
          ..style = PaintingStyle.stroke
          ..strokeWidth = 1
          ..color = color,
      );

  @override
  bool shouldRepaint(_WaveEdge old) => old.color != color;
}
