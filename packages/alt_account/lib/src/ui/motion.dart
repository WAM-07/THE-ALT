import 'dart:async';
import 'dart:math' as math;
import 'dart:ui' show ImageFilter;

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import 'design.dart';

/// How ALT's apps move (owner, 2026-12-12): ease-out (a fast start and a soft stop), lists staggered a few ms
/// apart, buttons that dip when pressed and spring back, menus that grow out of what opened them, a shake for a
/// wrong code, and fireworks only for real accomplishments. Every piece honours the phone's "remove animations".
///
/// How much of it plays depends on the [AltDesign] chosen on the phone: Original keeps only the press dip, Motion
/// plays all of it, Skills plays it shorter and without overshoot ([crisp]).
abstract final class AltMotion {
  /// Fast start, soft stop: most movement.
  static const Curve out = Cubic(0.16, 1, 0.3, 1);

  /// Overshoots a touch, then settles: a pressed button coming back, a reaction landing.
  static const Curve spring = Cubic(0.34, 1.56, 0.64, 1);

  /// The Skills design's ease-out (Emil Kowalski's): a stronger start than [out], and no overshoot.
  static const Curve crisp = Cubic(0.23, 1, 0.32, 1);

  static const Duration press = Duration(milliseconds: 90);
  static const Duration release = Duration(milliseconds: 420);
  static const Duration quick = Duration(milliseconds: 180);
  static const Duration base = Duration(milliseconds: 280);
  static const Duration gentle = Duration(milliseconds: 420);

  /// Between one list item and the next; only the first [staggerMax] wait, so a long list never drags.
  static const Duration stagger = Duration(milliseconds: 40);
  static const int staggerMax = 8;

  /// The person asked their phone to remove animations, or chose the Original design, which has none.
  static bool reduced(BuildContext context) => still(context) || AltDesignController.design == AltDesign.original;

  /// Only the phone's "remove animations" (the Original design still dips a pressed button).
  static bool still(BuildContext context) => MediaQuery.maybeDisableAnimationsOf(context) ?? false;

  /// The Skills design: shorter, no overshoot, smaller distances.
  static bool get crispDesign => AltDesignController.design == AltDesign.skills;
}

// ------------------------------------------------------------------ press

/// Dips when pressed and springs back when let go. Taps that are too quick to see still show the dip.
class AltPress extends StatefulWidget {
  const AltPress({super.key, this.child, this.builder, this.onTap, this.onLongPress, this.scale = 0.95, this.haptic = true})
      : assert(child != null || builder != null);

  final Widget? child;

  /// Draws the child knowing whether it is held down (the Skills design's buttons tighten their corners).
  final Widget Function(BuildContext context, bool pressed)? builder;
  final VoidCallback? onTap;
  final VoidCallback? onLongPress;
  final double scale;
  final bool haptic;

  @override
  State<AltPress> createState() => _AltPressState();
}

class _AltPressState extends State<AltPress> {
  bool _down = false;
  DateTime _at = DateTime.now();

  void _press() {
    _at = DateTime.now();
    setState(() => _down = true);
  }

  void _release() {
    // The first design let go at once; the later ones hold the dip long enough to be seen.
    final wait = AltDesignController.design == AltDesign.original ? Duration.zero : AltMotion.press - DateTime.now().difference(_at);
    if (wait > Duration.zero) {
      Future.delayed(wait, () {
        if (mounted) setState(() => _down = false);
      });
    } else if (mounted) {
      setState(() => _down = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final enabled = widget.onTap != null || widget.onLongPress != null;
    final still = AltMotion.still(context);
    final (Duration duration, Curve curve) = switch (AltDesignController.design) {
      // As ALTER's first Pressable: the same quick ease both ways.
      AltDesign.original => (const Duration(milliseconds: 160), const Cubic(0.2, 0.8, 0.2, 1)),
      AltDesign.motion => _down ? (AltMotion.press, AltMotion.out) : (AltMotion.release, AltMotion.spring),
      AltDesign.skills => _down ? (const Duration(milliseconds: 120), AltMotion.crisp) : (const Duration(milliseconds: 240), AltMotion.crisp),
    };
    final child = widget.builder?.call(context, _down && enabled) ?? widget.child!;
    return GestureDetector(
      behavior: HitTestBehavior.opaque,
      onTapDown: enabled ? (_) => _press() : null,
      onTapUp: enabled ? (_) => _release() : null,
      onTapCancel: enabled ? _release : null,
      onTap: widget.onTap == null
          ? null
          : () {
              if (widget.haptic) HapticFeedback.selectionClick();
              widget.onTap!();
            },
      onLongPress: widget.onLongPress == null
          ? null
          : () {
              _release();
              widget.onLongPress!();
            },
      child: AnimatedScale(
        scale: _down && !still ? widget.scale : 1,
        duration: duration,
        curve: curve,
        child: child,
      ),
    );
  }
}

// ------------------------------------------------------------------ lists

/// Fades and rises into place, [index] × [AltMotion.stagger] after the list appears. Pass [play] false for items
/// that were already on screen (a list refreshed from the server), so only new ones move.
class AltEntrance extends StatefulWidget {
  const AltEntrance({super.key, required this.child, this.index = 0, this.play = true, this.rise = 14});

  final Widget child;
  final int index;
  final bool play;
  final double rise;

  @override
  State<AltEntrance> createState() => _AltEntranceState();
}

class _AltEntranceState extends State<AltEntrance> with SingleTickerProviderStateMixin {
  final bool _crisp = AltMotion.crispDesign;
  late final AnimationController _c = AnimationController(vsync: this, duration: _crisp ? const Duration(milliseconds: 300) : AltMotion.gentle);
  late final Animation<double> _t = CurvedAnimation(parent: _c, curve: _crisp ? AltMotion.crisp : AltMotion.out);
  bool _started = false;
  Timer? _wait;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_started) return;
    _started = true;
    if (!widget.play || AltMotion.reduced(context)) {
      _c.value = 1;
      return;
    }
    // Skills: 30 ms apart and only the first six wait (Emil Kowalski: 30–80 ms, never block the list).
    final delay = _crisp ? const Duration(milliseconds: 30) * math.min(widget.index, 6) : AltMotion.stagger * math.min(widget.index, AltMotion.staggerMax);
    if (delay == Duration.zero) {
      _c.forward();
    } else {
      _wait = Timer(delay, () {
        if (mounted) _c.forward();
      });
    }
  }

  @override
  void dispose() {
    _wait?.cancel();
    _c.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => AnimatedBuilder(
        animation: _t,
        child: widget.child,
        builder: (context, child) => Opacity(
          opacity: _t.value.clamp(0.0, 1.0),
          child: Transform.translate(offset: Offset(0, (1 - _t.value) * (_crisp ? math.min(widget.rise, 8) : widget.rise)), child: child),
        ),
      );
}

// ------------------------------------------------------------------ shake

/// Shakes its [AltShake] (and buzzes) when something entered is wrong: a password, a code.
class AltShakeController extends ChangeNotifier {
  void shake() {
    HapticFeedback.heavyImpact();
    notifyListeners();
  }
}

class AltShake extends StatefulWidget {
  const AltShake({super.key, required this.controller, required this.child});

  final AltShakeController controller;
  final Widget child;

  @override
  State<AltShake> createState() => _AltShakeState();
}

class _AltShakeState extends State<AltShake> with SingleTickerProviderStateMixin {
  late final AnimationController _c = AnimationController(vsync: this, duration: const Duration(milliseconds: 460));

  void _go() {
    if (!AltMotion.reduced(context)) _c.forward(from: 0);
  }

  @override
  void initState() {
    super.initState();
    widget.controller.addListener(_go);
  }

  @override
  void didUpdateWidget(AltShake old) {
    super.didUpdateWidget(old);
    if (old.controller != widget.controller) {
      old.controller.removeListener(_go);
      widget.controller.addListener(_go);
    }
  }

  @override
  void dispose() {
    widget.controller.removeListener(_go);
    _c.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => AnimatedBuilder(
        animation: _c,
        child: widget.child,
        builder: (context, child) {
          final t = _c.value;
          // Four swings that die away.
          final dx = t == 0 || t == 1 ? 0.0 : math.sin(t * math.pi * 8) * 11 * (1 - t);
          return Transform.translate(offset: Offset(dx, 0), child: child);
        },
      );
}

// ------------------------------------------------------------------ typing

/// Three dots that rise in turn: someone (or an AI) is writing.
class AltTypingDots extends StatefulWidget {
  const AltTypingDots({super.key, this.color, this.size = 7});

  final Color? color;
  final double size;

  @override
  State<AltTypingDots> createState() => _AltTypingDotsState();
}

class _AltTypingDotsState extends State<AltTypingDots> with SingleTickerProviderStateMixin {
  late final AnimationController _c = AnimationController(vsync: this, duration: const Duration(milliseconds: 1100))..repeat();

  @override
  void dispose() {
    _c.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final color = widget.color ?? Theme.of(context).colorScheme.onSurfaceVariant;
    final still = AltMotion.reduced(context);
    return Semantics(
      label: 'Typing',
      child: AnimatedBuilder(
        animation: _c,
        builder: (context, _) => Row(mainAxisSize: MainAxisSize.min, children: [
          for (var i = 0; i < 3; i++)
            Builder(builder: (_) {
              final phase = (_c.value - i * 0.16) % 1;
              final lift = still || phase > 0.5 ? 0.0 : math.sin(phase * 2 * math.pi);
              return Padding(
                padding: EdgeInsets.symmetric(horizontal: widget.size * 0.28),
                child: Transform.translate(
                  offset: Offset(0, -lift * widget.size * 0.6),
                  child: Container(
                    width: widget.size,
                    height: widget.size,
                    decoration: BoxDecoration(color: color.withValues(alpha: 0.45 + 0.55 * lift), shape: BoxShape.circle),
                  ),
                ),
              );
            }),
        ]),
      ),
    );
  }
}

// ------------------------------------------------------------------ reactions

/// One reaction on a message, as the chips under it show it.
typedef AltReaction = ({String emoji, int count, bool mine});

/// The reactions under a message: each lands with a small spring when it first appears. Tapping one of them
/// (yours) takes it back, through [onTap].
class AltReactionChips extends StatelessWidget {
  const AltReactionChips({super.key, required this.reactions, this.onTap});

  final List<AltReaction> reactions;
  final ValueChanged<String>? onTap;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return Wrap(spacing: 4, runSpacing: 4, children: [
      for (final r in reactions)
        TweenAnimationBuilder<double>(
          key: ValueKey('${r.emoji}${r.count}${r.mine}'),
          tween: Tween(begin: AltMotion.reduced(context) ? 1 : 0.4, end: 1),
          duration: AltMotion.gentle,
          curve: AltMotion.spring,
          builder: (context, s, child) => Transform.scale(scale: s, child: child),
          child: Semantics(
            button: onTap != null,
            label: '${r.emoji} ${r.count}${r.mine ? ', yours' : ''}',
            excludeSemantics: true,
            child: GestureDetector(
              onTap: onTap == null ? null : () => onTap!(r.emoji),
              child: Container(
                padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 2),
                decoration: BoxDecoration(
                  color: r.mine ? scheme.primary.withValues(alpha: 0.18) : scheme.surfaceContainerHighest,
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(color: r.mine ? scheme.primary.withValues(alpha: 0.6) : scheme.outlineVariant),
                ),
                child: Text(r.count > 1 ? '${r.emoji} ${r.count}' : r.emoji, style: TextStyle(fontSize: 13, color: scheme.onSurface)),
              ),
            ),
          ),
        ),
    ]);
  }
}

// ------------------------------------------------------------------ message menu

/// One action in [showAltMessageMenu].
class AltMenuAction {
  const AltMenuAction(this.label, this.icon, this.onSelected, {this.destructive = false});

  final String label;
  final IconData icon;
  final VoidCallback onSelected;
  final bool destructive;
}

/// Holding a message (owner, 2026-12-12; like Instagram's chats): the message lifts out of a blurred chat, and a
/// menu grows out of it with [actions] (Copy, Report…) and, at the bottom, [reactions]. [anchor] is the message's
/// box on screen ([altRectOf]); [preview] draws it again on top. [onReact] gets the chosen reaction, or null when
/// the person taps the one they had chosen ([chosen]) to take it back.
Future<void> showAltMessageMenu(
  BuildContext context, {
  required Rect anchor,
  required Widget preview,
  required List<AltMenuAction> actions,
  bool alignRight = false,
  List<String> reactions = const [],
  String? chosen,
  ValueChanged<String?>? onReact,
}) {
  HapticFeedback.mediumImpact();
  final design = AltDesignController.design;
  return Navigator.of(context, rootNavigator: true).push(PageRouteBuilder<void>(
    opaque: false,
    barrierDismissible: true,
    barrierColor: Colors.transparent,
    // Original: no movement. Skills: a popover's 200 ms in, a quicker way out (asymmetric, Emil Kowalski).
    transitionDuration: switch (design) { AltDesign.original => Duration.zero, AltDesign.motion => AltMotion.base, AltDesign.skills => const Duration(milliseconds: 200) },
    reverseTransitionDuration: switch (design) { AltDesign.original => Duration.zero, AltDesign.motion => AltMotion.quick, AltDesign.skills => const Duration(milliseconds: 140) },
    pageBuilder: (context, animation, _) => _MessageMenu(
      animation: animation,
      anchor: anchor,
      preview: preview,
      actions: actions,
      alignRight: alignRight,
      reactions: reactions,
      chosen: chosen,
      onReact: onReact,
    ),
  ));
}

/// Where [key]'s widget is on screen, for [showAltMessageMenu].
Rect? altRectOf(GlobalKey key) {
  final box = key.currentContext?.findRenderObject();
  if (box is! RenderBox || !box.hasSize) return null;
  return box.localToGlobal(Offset.zero) & box.size;
}

class _MessageMenu extends StatelessWidget {
  const _MessageMenu({
    required this.animation,
    required this.anchor,
    required this.preview,
    required this.actions,
    required this.alignRight,
    required this.reactions,
    required this.chosen,
    required this.onReact,
  });

  final Animation<double> animation;
  final Rect anchor;
  final Widget preview;
  final List<AltMenuAction> actions;
  final bool alignRight;
  final List<String> reactions;
  final String? chosen;
  final ValueChanged<String?>? onReact;

  static const _width = 250.0;
  static const _row = 48.0;
  static const _reactionsHeight = 58.0;

  @override
  Widget build(BuildContext context) {
    final media = MediaQuery.of(context);
    final size = media.size;
    final scheme = Theme.of(context).colorScheme;
    final crisp = AltMotion.crispDesign;
    final curve = CurvedAnimation(parent: animation, curve: crisp ? AltMotion.crisp : AltMotion.out, reverseCurve: crisp ? AltMotion.crisp.flipped : Curves.easeInCubic);
    final menuHeight = actions.length * _row + (reactions.isEmpty ? 0 : _reactionsHeight + 1) + 12;
    // A long message is shown up to about half the screen.
    final previewHeight = math.min(anchor.height, size.height * 0.45);
    final bottomLimit = size.height - media.padding.bottom - 16;
    // Lift the message if the menu would not fit under it; never above the status bar.
    final shift = math.max(0.0, anchor.top + previewHeight + 10 + menuHeight - bottomLimit);
    final top = math.max(media.padding.top + 8, anchor.top - shift);
    final menuTop = top + previewHeight + 10;
    final left = (alignRight ? anchor.right - _width : anchor.left).clamp(12.0, size.width - _width - 12);

    return Material(
        type: MaterialType.transparency,
        child: Stack(children: [
          // The chat, blurred and dimmed; tapping it closes the menu.
          Positioned.fill(
            child: GestureDetector(
              onTap: () => Navigator.of(context).pop(),
              child: AnimatedBuilder(
                animation: curve,
                builder: (context, _) => BackdropFilter(
                  filter: ImageFilter.blur(sigmaX: 8 * curve.value, sigmaY: 8 * curve.value),
                  child: ColoredBox(color: Colors.black.withValues(alpha: 0.32 * curve.value)),
                ),
              ),
            ),
          ),
          // The message, lifted a little.
          AnimatedBuilder(
            animation: curve,
            child: SizedBox(
              width: anchor.width,
              height: previewHeight,
              child: IgnorePointer(child: ClipRect(child: OverflowBox(alignment: Alignment.topCenter, maxHeight: anchor.height, child: preview))),
            ),
            builder: (context, child) => Positioned(
              left: anchor.left,
              top: anchor.top + (top - anchor.top) * curve.value,
              child: Transform.scale(scale: 1 + 0.03 * curve.value, alignment: alignRight ? Alignment.centerRight : Alignment.centerLeft, child: child),
            ),
          ),
          // The menu, growing out of the message's corner.
          Positioned(
            left: left,
            top: menuTop,
            width: _width,
            child: FadeTransition(
              opacity: curve,
              child: ScaleTransition(
                // Never from nothing: Skills grows from 95% (Emil Kowalski), Motion from 60%.
                scale: Tween<double>(begin: crisp ? 0.95 : 0.6, end: 1).animate(curve),
                alignment: alignRight ? Alignment.topRight : Alignment.topLeft,
                child: Material(
                  color: scheme.surfaceContainerHigh,
                  elevation: 8,
                  shadowColor: Colors.black54,
                  borderRadius: BorderRadius.circular(18),
                  clipBehavior: Clip.antiAlias,
                  child: Padding(
                    padding: const EdgeInsets.symmetric(vertical: 6),
                    child: Column(mainAxisSize: MainAxisSize.min, children: [
                      for (final a in actions)
                        InkWell(
                          onTap: () {
                            Navigator.of(context).pop();
                            a.onSelected();
                          },
                          child: SizedBox(
                            height: _row,
                            child: Padding(
                              padding: const EdgeInsets.symmetric(horizontal: 16),
                              child: Row(children: [
                                Expanded(
                                  child: Text(a.label,
                                      style: TextStyle(fontSize: 15, fontWeight: FontWeight.w600, color: a.destructive ? scheme.error : scheme.onSurface)),
                                ),
                                Icon(a.icon, size: 20, color: a.destructive ? scheme.error : scheme.onSurfaceVariant),
                              ]),
                            ),
                          ),
                        ),
                      if (reactions.isNotEmpty) ...[
                        Divider(height: 1, color: scheme.outlineVariant),
                        SizedBox(
                          height: _reactionsHeight,
                          child: Row(mainAxisAlignment: MainAxisAlignment.spaceEvenly, children: [
                            for (var i = 0; i < reactions.length; i++)
                              _ReactionButton(
                                  emoji: reactions[i],
                                  index: i,
                                  chosen: reactions[i] == chosen,
                                  onTap: () {
                                    Navigator.of(context).pop();
                                    onReact?.call(reactions[i] == chosen ? null : reactions[i]);
                                  }),
                          ]),
                        ),
                      ],
                    ]),
                  ),
                ),
              ),
            ),
          ),
        ]));
  }
}

/// A reaction in the menu: they pop in one after another, and the chosen one sits on a disc.
class _ReactionButton extends StatelessWidget {
  const _ReactionButton({required this.emoji, required this.index, required this.chosen, required this.onTap});

  final String emoji;
  final int index;
  final bool chosen;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final still = AltMotion.reduced(context);
    return TweenAnimationBuilder<double>(
      tween: Tween(begin: still ? 1 : 0, end: 1),
      // Each one a few ms after the one before.
      duration: AltMotion.gentle + AltMotion.stagger * index,
      curve: Interval((index * 0.08).clamp(0, 0.5), 1, curve: AltMotion.spring),
      builder: (context, s, child) => Transform.scale(scale: s, child: child),
      child: Semantics(
        button: true,
        selected: chosen,
        label: chosen ? '$emoji, your reaction: tap to remove' : 'React $emoji',
        excludeSemantics: true,
        child: AltPress(
          onTap: onTap,
          scale: 0.8,
          child: Container(
            width: 38,
            height: 38,
            alignment: Alignment.center,
            decoration: BoxDecoration(color: chosen ? scheme.primary.withValues(alpha: 0.22) : Colors.transparent, shape: BoxShape.circle),
            child: Text(emoji, style: const TextStyle(fontSize: 24)),
          ),
        ),
      ),
    );
  }
}

// ------------------------------------------------------------------ celebration

/// Fireworks and a check for an accomplishment that deserves it: an AI verified, a purchase made, a sale, a
/// published version (not for everyday saves). Taps close it; it closes itself after [hold].
Future<void> showAltCelebration(
  BuildContext context, {
  required String title,
  String? message,
  IconData icon = Icons.check_rounded,
  Duration hold = const Duration(milliseconds: 2800),
}) {
  if (AltDesignController.design == AltDesign.original) {
    // The first design said it with a plain message at the bottom of the screen.
    ScaffoldMessenger.maybeOf(context)?.showSnackBar(SnackBar(content: Text(message == null ? title : '$title. $message')));
    return Future<void>.value();
  }
  HapticFeedback.heavyImpact();
  return Navigator.of(context, rootNavigator: true).push(PageRouteBuilder<void>(
    opaque: false,
    barrierDismissible: true,
    barrierColor: Colors.transparent,
    transitionDuration: AltMotion.base,
    reverseTransitionDuration: AltMotion.quick,
    pageBuilder: (context, animation, _) => _Celebration(animation: animation, title: title, message: message, icon: icon, hold: hold),
  ));
}

class _Celebration extends StatefulWidget {
  const _Celebration({required this.animation, required this.title, required this.message, required this.icon, required this.hold});

  final Animation<double> animation;
  final String title;
  final String? message;
  final IconData icon;
  final Duration hold;

  @override
  State<_Celebration> createState() => _CelebrationState();
}

class _CelebrationState extends State<_Celebration> with SingleTickerProviderStateMixin {
  late final AnimationController _sky = AnimationController(vsync: this, duration: const Duration(milliseconds: 2600));
  Timer? _close;
  List<_Burst> _bursts = const [];

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_close != null) return;
    final scheme = Theme.of(context).colorScheme;
    final colors = [scheme.primary, scheme.tertiary, const Color(0xFFFFC857), const Color(0xFFFF6B8A), const Color(0xFF7CE0B6), const Color(0xFF8AB4FF)];
    final r = math.Random();
    _bursts = [
      for (var i = 0; i < 6; i++)
        _Burst(
          at: Offset(0.15 + r.nextDouble() * 0.7, 0.12 + r.nextDouble() * 0.38),
          start: i * 0.11,
          color: colors[i % colors.length],
          accent: colors[(i + 2) % colors.length],
          seed: r.nextInt(1 << 30),
        ),
    ];
    if (!AltMotion.reduced(context)) _sky.forward();
    _close = Timer(widget.hold, () {
      if (mounted && ModalRoute.of(context)?.isCurrent == true) Navigator.of(context).pop();
    });
    Future.delayed(const Duration(milliseconds: 380), HapticFeedback.lightImpact);
  }

  @override
  void dispose() {
    _close?.cancel();
    _sky.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final scheme = theme.colorScheme;
    final pop = CurvedAnimation(parent: widget.animation, curve: AltMotion.spring, reverseCurve: Curves.easeIn);
    return Material(
      type: MaterialType.transparency,
      child: GestureDetector(
        onTap: () => Navigator.of(context).pop(),
        child: Stack(children: [
          Positioned.fill(child: FadeTransition(opacity: widget.animation, child: ColoredBox(color: Colors.black.withValues(alpha: 0.45)))),
          Positioned.fill(child: IgnorePointer(child: CustomPaint(painter: _Fireworks(_sky, _bursts)))),
          Center(
            child: ScaleTransition(
              scale: pop,
              child: FadeTransition(
                opacity: widget.animation,
                child: Container(
                  margin: const EdgeInsets.symmetric(horizontal: 36),
                  padding: const EdgeInsets.fromLTRB(24, 28, 24, 24),
                  constraints: const BoxConstraints(maxWidth: 340),
                  decoration: BoxDecoration(
                    color: scheme.surfaceContainerHigh,
                    borderRadius: BorderRadius.circular(28),
                    boxShadow: const [BoxShadow(color: Colors.black45, blurRadius: 40, offset: Offset(0, 18))],
                  ),
                  child: Column(mainAxisSize: MainAxisSize.min, children: [
                    _DrawnBadge(icon: widget.icon, color: scheme.primary),
                    const SizedBox(height: 18),
                    Text(widget.title,
                        textAlign: TextAlign.center, style: theme.textTheme.titleLarge?.copyWith(fontWeight: FontWeight.w800, color: scheme.onSurface)),
                    if (widget.message != null) ...[
                      const SizedBox(height: 8),
                      Text(widget.message!, textAlign: TextAlign.center, style: theme.textTheme.bodyMedium?.copyWith(color: scheme.onSurfaceVariant)),
                    ],
                  ]),
                ),
              ),
            ),
          ),
        ]),
      ),
    );
  }
}

/// A ring that draws itself, then the icon springs into it.
class _DrawnBadge extends StatelessWidget {
  const _DrawnBadge({required this.icon, required this.color});

  final IconData icon;
  final Color color;

  @override
  Widget build(BuildContext context) => TweenAnimationBuilder<double>(
        tween: Tween(begin: AltMotion.reduced(context) ? 1 : 0, end: 1),
        duration: const Duration(milliseconds: 900),
        builder: (context, t, _) {
          final ring = AltMotion.out.transform((t / 0.55).clamp(0, 1));
          final mark = AltMotion.spring.transform(((t - 0.45) / 0.55).clamp(0, 1));
          return SizedBox(
            width: 76,
            height: 76,
            child: CustomPaint(
              painter: _Ring(ring, color),
              child: Center(child: Transform.scale(scale: mark, child: Icon(icon, size: 40, color: color))),
            ),
          );
        },
      );
}

class _Ring extends CustomPainter {
  _Ring(this.t, this.color);

  final double t;
  final Color color;

  @override
  void paint(Canvas canvas, Size size) {
    final rect = Offset.zero & size;
    canvas.drawCircle(rect.center, size.width / 2, Paint()..color = color.withValues(alpha: 0.14 * t));
    canvas.drawArc(
      rect.deflate(2),
      -math.pi / 2,
      2 * math.pi * t,
      false,
      Paint()
        ..color = color
        ..style = PaintingStyle.stroke
        ..strokeWidth = 3.5
        ..strokeCap = StrokeCap.round,
    );
  }

  @override
  bool shouldRepaint(_Ring old) => old.t != t || old.color != color;
}

class _Burst {
  const _Burst({required this.at, required this.start, required this.color, required this.accent, required this.seed});

  /// Where it bursts, as a fraction of the screen.
  final Offset at;

  /// When, as a fraction of the show.
  final double start;
  final Color color;
  final Color accent;
  final int seed;
}

/// Each burst: a rocket climbs from the bottom, then about 40 sparks fly out, fall a little and fade.
class _Fireworks extends CustomPainter {
  _Fireworks(this.sky, this.bursts) : super(repaint: sky);

  final Animation<double> sky;
  final List<_Burst> bursts;

  static const _climb = 0.16;
  static const _life = 0.5;

  @override
  void paint(Canvas canvas, Size size) {
    final now = sky.value;
    if (now == 0 || now == 1) return;
    for (final b in bursts) {
      final t = now - b.start;
      if (t < 0) continue;
      final target = Offset(b.at.dx * size.width, b.at.dy * size.height);
      if (t < _climb) {
        // The rocket, slowing as it climbs (ease-out).
        final p = AltMotion.out.transform(t / _climb);
        final from = Offset(target.dx + (b.seed % 40 - 20), size.height + 10);
        final head = Offset.lerp(from, target, p)!;
        final tail = Offset.lerp(from, target, math.max(0, p - 0.12))!;
        canvas.drawLine(
            tail,
            head,
            Paint()
              ..color = b.color.withValues(alpha: 0.9)
              ..strokeWidth = 2.4
              ..strokeCap = StrokeCap.round);
        continue;
      }
      final age = (t - _climb) / _life;
      if (age > 1) continue;
      final r = math.Random(b.seed);
      final reach = math.min(size.width, size.height) * (0.16 + r.nextDouble() * 0.08);
      final spread = AltMotion.out.transform(age);
      final fade = 1 - Curves.easeIn.transform(age);
      const sparks = 42;
      for (var i = 0; i < sparks; i++) {
        final angle = i / sparks * 2 * math.pi + r.nextDouble() * 0.12;
        final speed = 0.7 + r.nextDouble() * 0.3;
        final fall = age * age * reach * 0.35;
        final head = target + Offset(math.cos(angle), math.sin(angle)) * reach * spread * speed + Offset(0, fall);
        final tail = target + Offset(math.cos(angle), math.sin(angle)) * reach * math.max(0, spread - 0.14) * speed + Offset(0, fall * 0.8);
        canvas.drawLine(
            tail,
            head,
            Paint()
              ..color = (i.isEven ? b.color : b.accent).withValues(alpha: fade)
              ..strokeWidth = 2.2
              ..strokeCap = StrokeCap.round);
      }
      // A flash where it burst.
      if (age < 0.18) canvas.drawCircle(target, 22 * (1 - age / 0.18), Paint()..color = Colors.white.withValues(alpha: 0.5 * (1 - age / 0.18)));
    }
  }

  @override
  bool shouldRepaint(_Fireworks old) => false;
}
