import 'package:flutter/material.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';

/// How the ALT apps' elements look and move, separate from their colours (owner, 2026-12-12: "theme means
/// changing colors while design means changing elements"). The earlier designs stay, so a new one that isn't
/// good enough can be swapped back on the phone.
enum AltDesign {
  /// The first design: everything as it was before motion arrived. Nothing springs, staggers or shakes.
  original('Original', 'The first design. Buttons dip when pressed; nothing else moves.'),

  /// The second design (2026-12-12): buttons spring back, lists stagger in, menus grow out of what was held,
  /// a wrong code shakes and real accomplishments get fireworks.
  motion('Motion', 'Buttons spring back, lists arrive one after another, menus grow out of what you held.'),

  /// The third design, made with the design skills (frontend-design, Impeccable, Emil Kowalski's motion rules,
  /// the anti-slop checks): quieter solid surfaces, labels in sentence case, buttons that tighten their corners
  /// when pressed, short ease-out motion with no overshoot, and the AI's card that tilts under a finger.
  skills('Skills', 'The newest. Calmer surfaces, crisper motion, and an AI card that tilts under your finger.');

  const AltDesign(this.label, this.note);

  final String label;
  final String note;

  /// The newest design, until the person picks another.
  static const AltDesign fallback = AltDesign.skills;

  static AltDesign byName(String? name) => values.firstWhere((d) => d.name == name, orElse: () => fallback);
}

/// The design chosen on this phone. Apps load it before the first frame and rebuild when it changes.
abstract final class AltDesignController {
  static final ValueNotifier<AltDesign> current = ValueNotifier<AltDesign>(AltDesign.fallback);
  static const _storage = FlutterSecureStorage(aOptions: AndroidOptions(encryptedSharedPreferences: true));
  static const _key = 'alt_design';

  static AltDesign get design => current.value;

  /// Reads the choice saved on this phone; without one (or without storage) it is the newest design.
  static Future<void> load() async {
    try {
      current.value = AltDesign.byName(await _storage.read(key: _key));
    } catch (_) {
      current.value = AltDesign.fallback;
    }
  }

  static Future<void> set(AltDesign design) async {
    current.value = design;
    try {
      await _storage.write(key: _key, value: design.name);
    } catch (_) {
      // The choice still applies until the app closes.
    }
  }
}

/// Settings → Design: the three designs, each with a line on what changes. Colours stay with the theme.
Future<void> showAltDesignPicker(BuildContext context) => showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      showDragHandle: true,
      builder: (ctx) {
        final scheme = Theme.of(ctx).colorScheme;
        final text = Theme.of(ctx).textTheme;
        return SafeArea(
          child: Padding(
            padding: const EdgeInsets.fromLTRB(20, 0, 20, 16),
            child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text('Design', style: text.titleLarge?.copyWith(fontWeight: FontWeight.w700)),
              const SizedBox(height: 4),
              Text('How buttons, cards, lists and menus look and move. Colours come from the theme.',
                  style: text.bodyMedium?.copyWith(color: scheme.onSurfaceVariant)),
              const SizedBox(height: 16),
              for (final d in AltDesign.values.reversed) ...[
                _DesignTile(
                  design: d,
                  selected: d == AltDesignController.design,
                  onTap: () {
                    Navigator.pop(ctx);
                    AltDesignController.set(d);
                  },
                ),
                const SizedBox(height: 8),
              ],
            ]),
          ),
        );
      },
    );

class _DesignTile extends StatelessWidget {
  const _DesignTile({required this.design, required this.selected, required this.onTap});
  final AltDesign design;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final text = Theme.of(context).textTheme;
    final newest = design == AltDesign.values.last;
    return Semantics(
      selected: selected,
      button: true,
      child: Material(
        color: selected ? scheme.primary.withValues(alpha: 0.12) : scheme.onSurface.withValues(alpha: 0.04),
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(16),
          side: BorderSide(color: selected ? scheme.primary : Colors.transparent, width: 1.5),
        ),
        clipBehavior: Clip.antiAlias,
        child: InkWell(
          onTap: onTap,
          child: Padding(
            padding: const EdgeInsets.fromLTRB(16, 14, 12, 14),
            child: Row(children: [
              Expanded(
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Row(children: [
                    Text(design.label, style: text.titleMedium?.copyWith(fontWeight: FontWeight.w700)),
                    if (newest) ...[
                      const SizedBox(width: 8),
                      Text('Newest', style: text.labelMedium?.copyWith(color: scheme.primary, fontWeight: FontWeight.w600)),
                    ],
                  ]),
                  const SizedBox(height: 3),
                  Text(design.note, style: text.bodySmall?.copyWith(color: scheme.onSurfaceVariant, height: 1.35)),
                ]),
              ),
              const SizedBox(width: 8),
              Icon(selected ? Icons.radio_button_checked_rounded : Icons.radio_button_off_rounded,
                  color: selected ? scheme.primary : scheme.onSurfaceVariant),
            ]),
          ),
        ),
      ),
    );
  }
}
