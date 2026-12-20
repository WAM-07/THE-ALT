import 'package:flutter/material.dart';
import 'package:shared_preferences/shared_preferences.dart';

/// One look for ALTERA: the brand colours and the surfaces they sit on. [AppColors] reads every value from the
/// active palette, so choosing one in Settings → Preferences → Theme re-colours the whole app (owner, 2026-12-20:
/// "a pinkish light theme and some other shades as well ... so I can shift the theme in app and test").
///
/// A palette with a [mode] is always light or always dark; Original follows the Light Mode switch, as before.
/// Status colours (success, warning, error, the AI badge) are not part of a palette: they mean the same everywhere.
class AlteraPalette {
  const AlteraPalette({
    required this.id,
    required this.name,
    required this.note,
    required this.mode,
    required this.primary,
    required this.primaryLight,
    required this.primaryDark,
    required this.secondary,
    required this.accent,
    required this.background,
    required this.surface,
    required this.surfaceVariant,
    required this.ink,
    required this.text,
    required this.textSecondary,
    required this.textTertiary,
    required this.border,
    required this.divider,
    required this.backgroundDark,
    required this.surfaceDark,
    required this.surfaceVariantDark,
    required this.textDark,
    required this.textSecondaryDark,
    required this.textTertiaryDark,
    required this.borderDark,
    required this.dividerDark,
  });

  final String id;
  final String name;
  final String note;

  /// [ThemeMode.light] or [ThemeMode.dark] for a fixed palette; null follows the Light Mode switch.
  final ThemeMode? mode;

  final Color primary, primaryLight, primaryDark, secondary, accent;

  // light surfaces and text
  final Color background, surface, surfaceVariant, ink, text, textSecondary, textTertiary, border, divider;

  // dark surfaces and text
  final Color backgroundDark, surfaceDark, surfaceVariantDark, textDark, textSecondaryDark, textTertiaryDark, borderDark, dividerDark;

  /// The swatches the picker shows: the canvas, the card, the brand colour and its partner.
  List<Color> get swatches => mode == ThemeMode.dark
      ? [backgroundDark, surfaceVariantDark, primary, secondary]
      : [background, surfaceVariant, primary, secondary];
}

// Deep plum: Rosé Night's dark side, also given to the light-only palettes so every palette is complete (it is
// never shown while their mode is light).
abstract final class _Night {
  static const bg = Color(0xFF170C13);
  static const surface = Color(0xFF23131D);
  static const variant = Color(0xFF321B2A);
  static const text = Color(0xFFFBEAF1);
  static const text2 = Color(0xFFC9A6B8);
  static const text3 = Color(0xFF93738A);
  static const border = Color(0xFF3A2232);
}

class AlteraPalettes {
  /// Soft rose on blush paper with plum ink. The new look, and the default.
  static const blush = AlteraPalette(
    id: 'blush',
    name: 'Blush',
    note: 'Rose on soft pink, plum ink',
    mode: ThemeMode.light,
    primary: Color(0xFFD63D72),
    primaryLight: Color(0xFFEE7AA0),
    primaryDark: Color(0xFFB72C5D),
    secondary: Color(0xFFFFA98F),
    accent: Color(0xFFFF6F91),
    background: Color(0xFFFFF5F8),
    surface: Color(0xFFFFFFFF),
    surfaceVariant: Color(0xFFFBE8EF),
    ink: Color(0xFF2A1520),
    text: Color(0xFF3A2430),
    textSecondary: Color(0xFF7A6070),
    textTertiary: Color(0xFFA58E9A),
    border: Color(0xFFF1DAE3),
    divider: Color(0xFFFBEEF3),
    backgroundDark: _Night.bg,
    surfaceDark: _Night.surface,
    surfaceVariantDark: _Night.variant,
    textDark: _Night.text,
    textSecondaryDark: _Night.text2,
    textTertiaryDark: _Night.text3,
    borderDark: _Night.border,
    dividerDark: _Night.surface,
  );

  /// Cherry-blossom pink and lavender on near-white: the lightest, airiest one.
  static const sakura = AlteraPalette(
    id: 'sakura',
    name: 'Sakura',
    note: 'Blossom pink and lavender on white',
    mode: ThemeMode.light,
    primary: Color(0xFFD94E8F),
    primaryLight: Color(0xFFF08DBA),
    primaryDark: Color(0xFFBC3A76),
    secondary: Color(0xFFB79CFF),
    accent: Color(0xFFF59AC4),
    background: Color(0xFFFDFAFC),
    surface: Color(0xFFFFFFFF),
    surfaceVariant: Color(0xFFF7EEF5),
    ink: Color(0xFF2B2140),
    text: Color(0xFF362B47),
    textSecondary: Color(0xFF756A87),
    textTertiary: Color(0xFFA49CB3),
    border: Color(0xFFEFE4EF),
    divider: Color(0xFFF8F2F7),
    backgroundDark: _Night.bg,
    surfaceDark: _Night.surface,
    surfaceVariantDark: _Night.variant,
    textDark: _Night.text,
    textSecondaryDark: _Night.text2,
    textTertiaryDark: _Night.text3,
    borderDark: _Night.border,
    dividerDark: _Night.surface,
  );

  /// Coral pink on warm cream: closest to ALTERA's orange roots.
  static const peach = AlteraPalette(
    id: 'peach',
    name: 'Peach',
    note: 'Coral pink on warm cream',
    mode: ThemeMode.light,
    primary: Color(0xFFE0574F),
    primaryLight: Color(0xFFF2877F),
    primaryDark: Color(0xFFC4443D),
    secondary: Color(0xFFFFB991),
    accent: Color(0xFFFF7A8A),
    background: Color(0xFFFFF8F3),
    surface: Color(0xFFFFFFFF),
    surfaceVariant: Color(0xFFFCEDE4),
    ink: Color(0xFF2D1A14),
    text: Color(0xFF3B2820),
    textSecondary: Color(0xFF7E665B),
    textTertiary: Color(0xFFAB958A),
    border: Color(0xFFF3E1D7),
    divider: Color(0xFFFBF1EB),
    backgroundDark: _Night.bg,
    surfaceDark: _Night.surface,
    surfaceVariantDark: _Night.variant,
    textDark: _Night.text,
    textSecondaryDark: _Night.text2,
    textTertiaryDark: _Night.text3,
    borderDark: _Night.border,
    dividerDark: _Night.surface,
  );

  /// Violet with a pink partner on pale lavender.
  static const lilac = AlteraPalette(
    id: 'lilac',
    name: 'Lilac',
    note: 'Violet and pink on pale lavender',
    mode: ThemeMode.light,
    primary: Color(0xFF8E4FD8),
    primaryLight: Color(0xFFB088EC),
    primaryDark: Color(0xFF7438BC),
    secondary: Color(0xFFF49AC2),
    accent: Color(0xFFE56FB0),
    background: Color(0xFFFAF7FE),
    surface: Color(0xFFFFFFFF),
    surfaceVariant: Color(0xFFF1EAFB),
    ink: Color(0xFF23183A),
    text: Color(0xFF30264A),
    textSecondary: Color(0xFF706787),
    textTertiary: Color(0xFFA19AB4),
    border: Color(0xFFE8E0F4),
    divider: Color(0xFFF5F0FC),
    backgroundDark: _Night.bg,
    surfaceDark: _Night.surface,
    surfaceVariantDark: _Night.variant,
    textDark: _Night.text,
    textSecondaryDark: _Night.text2,
    textTertiaryDark: _Night.text3,
    borderDark: _Night.border,
    dividerDark: _Night.surface,
  );

  /// Pink neon on deep plum: the dark one.
  static const roseNight = AlteraPalette(
    id: 'rose-night',
    name: 'Rosé Night',
    note: 'Pink on deep plum, dark',
    mode: ThemeMode.dark,
    primary: Color(0xFFFF6FA3),
    primaryLight: Color(0xFFFF9BC0),
    primaryDark: Color(0xFFE5508A),
    secondary: Color(0xFFFFB3C7),
    accent: Color(0xFFFF8FB5),
    background: Color(0xFFFFF5F8),
    surface: Color(0xFFFFFFFF),
    surfaceVariant: Color(0xFFFBE8EF),
    ink: Color(0xFF2A1520),
    text: Color(0xFF3A2430),
    textSecondary: Color(0xFF7A6070),
    textTertiary: Color(0xFFA58E9A),
    border: Color(0xFFF1DAE3),
    divider: Color(0xFFFBEEF3),
    backgroundDark: _Night.bg,
    surfaceDark: _Night.surface,
    surfaceVariantDark: _Night.variant,
    textDark: _Night.text,
    textSecondaryDark: _Night.text2,
    textTertiaryDark: _Night.text3,
    borderDark: _Night.border,
    dividerDark: _Night.surface,
  );

  /// ALTERA as it was: orange, light or dark with the Light Mode switch.
  static const original = AlteraPalette(
    id: 'original',
    name: 'Original',
    note: 'The first orange look, light or dark',
    mode: null,
    primary: Color(0xFFFF6B2B),
    primaryLight: Color(0xFFFF8F5E),
    primaryDark: Color(0xFFE5581E),
    secondary: Color(0xFFFFB347),
    accent: Color(0xFFFF3D71),
    background: Color(0xFFFAFAFA),
    surface: Color(0xFFFFFFFF),
    surfaceVariant: Color(0xFFF4F4F5),
    ink: Color(0xFF18181B),
    text: Color(0xFF27272A),
    textSecondary: Color(0xFF71717A),
    textTertiary: Color(0xFFA1A1AA),
    border: Color(0xFFE4E4E7),
    divider: Color(0xFFF4F4F5),
    backgroundDark: Color(0xFF020617),
    surfaceDark: Color(0xFF0F172A),
    surfaceVariantDark: Color(0xFF1E293B),
    textDark: Color(0xFFF1F5F9),
    textSecondaryDark: Color(0xFF94A3B8),
    textTertiaryDark: Color(0xFF64748B),
    borderDark: Color(0xFF1E293B),
    dividerDark: Color(0xFF0F172A),
  );

  static const all = [blush, sakura, peach, lilac, roseNight, original];

  static AlteraPalette byId(String? id) => all.firstWhere((p) => p.id == id, orElse: () => blush);
}

/// The chosen palette, saved on the phone. Read it with [palette]; listen to [current] to rebuild.
class AlteraPaletteController {
  static const _key = 'altera_palette';
  static final ValueNotifier<AlteraPalette> current = ValueNotifier(AlteraPalettes.blush);

  static AlteraPalette get palette => current.value;

  static Future<void> load() async {
    final prefs = await SharedPreferences.getInstance();
    current.value = AlteraPalettes.byId(prefs.getString(_key));
  }

  static Future<void> set(AlteraPalette p) async {
    current.value = p;
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(_key, p.id);
  }
}
