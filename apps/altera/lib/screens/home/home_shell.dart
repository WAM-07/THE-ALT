import 'package:alt_account/alt_account.dart';
import 'dart:math' as math;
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
      // The bar is one arch (owner, 2026-12-21): its top edge curves down from the middle to the sides, the buttons
      // follow the curve, and the edge swells into a small crest over the selected button, gliding to a new one.
      bottomNavigationBar: keyboardOpen ? null : _ArchBar(
        selected: displayIndex,
        items: [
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
          _ComposeButton(onTap: () => _onTap(context, 2)),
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

/// ALTERA's bottom bar as an arch. [items] are laid out evenly across it (the middle one is the compose mark); each
/// sits on the curve, so the side buttons are lower than the middle, and the item at [selected] rises into the crest.
class _ArchBar extends StatelessWidget {
  const _ArchBar({required this.items, required this.selected});

  final List<Widget> items;
  final int selected;

  /// How far the edge falls from the middle to the ends, how high the crest swells and how wide it is each side.
  static const double sag = 22, crest = 12, crestHalfWidth = 46;
  static const double height = 96;
  static const _glide = Duration(milliseconds: 380);
  static const _curve = Curves.easeOutCubic;

  /// The arch alone, as a distance down from the top of the bar at [x], on a bar [w] wide: part of a circle.
  static double archAt(double x, double w) {
    final half = w / 2;
    final r = (half * half + sag * sag) / (2 * sag);
    final dx = (x - half).abs().clamp(0.0, half);
    return crest + r - math.sqrt(r * r - dx * dx);
  }

  /// The swell over the selected button at [cx]: a smooth bump [crest] high that fades to nothing at its edges.
  static double swellAt(double x, double cx, double amount) {
    final t = (x - cx) / crestHalfWidth;
    if (t.abs() >= 1) return 0;
    return amount * crest * (1 + math.cos(math.pi * t)) / 2;
  }

  static Path outline(Size size, double cx, double amount, {bool close = true}) {
    final p = Path()..moveTo(0, archAt(0, size.width) - swellAt(0, cx, amount));
    for (double x = 2; x <= size.width; x += 2) {
      p.lineTo(x, archAt(x, size.width) - swellAt(x, cx, amount));
    }
    if (close) {
      p
        ..lineTo(size.width, size.height)
        ..lineTo(0, size.height)
        ..close();
    }
    return p;
  }

  @override
  Widget build(BuildContext context) {
    final dark = Theme.of(context).brightness == Brightness.dark;
    final edge = (dark ? Colors.white : Colors.black).withOpacity(0.08);
    final bottomInset = MediaQuery.paddingOf(context).bottom;
    // The middle (compose) button is never "selected": it opens a new page instead of a tab.
    final mid = items.length ~/ 2;
    final crestOn = selected != mid;
    return SizedBox(
      height: height + bottomInset * 0.4,
      child: LayoutBuilder(builder: (context, box) {
        final w = box.maxWidth;
        final slot = w / items.length;
        double centreOf(int i) => slot * (i + 0.5);
        return TweenAnimationBuilder<double>(
          tween: Tween(end: centreOf(selected)),
          duration: _glide,
          curve: _curve,
          builder: (context, cx, _) => TweenAnimationBuilder<double>(
            tween: Tween(end: crestOn ? 1 : 0),
            duration: _glide,
            curve: _curve,
            builder: (context, amount, _) => Stack(
              clipBehavior: Clip.none,
              children: [
                Positioned.fill(
                  child: ClipPath(
                    clipper: _ArchClip(cx, amount),
                    child: BackdropFilter(
                      filter: ImageFilter.blur(sigmaX: 15, sigmaY: 15),
                      child: CustomPaint(
                        foregroundPainter: _ArchEdge(cx, amount, edge),
                        child: ColoredBox(color: Theme.of(context).cardColor.withOpacity(0.8)),
                      ),
                    ),
                  ),
                ),
                for (var i = 0; i < items.length; i++)
                  AnimatedPositioned(
                    duration: _glide,
                    curve: _curve,
                    left: centreOf(i) - 32,
                    width: 64,
                    // On the curve, a little below the edge; the selected one lifts into the crest.
                    top: i == mid
                        ? archAt(centreOf(i), w) + 2
                        : archAt(centreOf(i), w) + (i == selected ? 10 - crest * 0.75 : 10),
                    child: Center(child: items[i]),
                  ),
              ],
            ),
          ),
        );
      }),
    );
  }
}

class _ArchClip extends CustomClipper<Path> {
  const _ArchClip(this.cx, this.amount);
  final double cx, amount;

  @override
  Path getClip(Size size) => _ArchBar.outline(size, cx, amount);

  @override
  bool shouldReclip(_ArchClip old) => old.cx != cx || old.amount != amount;
}

/// The hairline along the arch, where the flat bar had its top border.
class _ArchEdge extends CustomPainter {
  _ArchEdge(this.cx, this.amount, this.color);
  final double cx, amount;
  final Color color;

  @override
  void paint(Canvas canvas, Size size) => canvas.drawPath(
        _ArchBar.outline(size, cx, amount, close: false),
        Paint()
          ..style = PaintingStyle.stroke
          ..strokeWidth = 1
          ..color = color,
      );

  @override
  bool shouldRepaint(_ArchEdge old) => old.cx != cx || old.amount != amount || old.color != color;
}
