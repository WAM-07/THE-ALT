import 'package:alt_account/alt_account.dart' show AltDesign, AltDesignController;
import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';

import 'palettes.dart';

export 'palettes.dart';

/// ALTERA's colours. Brand colours and surfaces come from the palette chosen in Settings → Preferences → Theme
/// ([AlteraPaletteController]), so they are getters: never use them in `const` expressions. Status colours below
/// mean the same in every palette and stay constant.
class AppColors {
  static AlteraPalette get _p => AlteraPaletteController.palette;

  // ─── Brand ──────────────────────────────────────────────────────────────
  static Color get primary => _p.primary;
  static Color get primaryLight => _p.primaryLight;
  static Color get primaryDark => _p.primaryDark;
  static Color get secondary => _p.secondary;
  static Color get accent => _p.accent;

  // ─── Light surfaces ─────────────────────────────────────────────────────
  static Color get background => _p.background;
  static Color get surface => _p.surface;
  static Color get surfaceVariant => _p.surfaceVariant;
  static Color get navy => _p.ink;
  static Color get text => _p.text;
  static Color get textSecondary => _p.textSecondary;
  static Color get textTertiary => _p.textTertiary;
  static Color get subtle => _p.border;
  static Color get border => _p.border;
  static Color get divider => _p.divider;

  // ─── Dark surfaces ──────────────────────────────────────────────────────
  static Color get backgroundDark => _p.backgroundDark;
  static Color get surfaceDark => _p.surfaceDark;
  static Color get surfaceVariantDark => _p.surfaceVariantDark;
  static Color get textDark => _p.textDark;
  static Color get textSecondaryDark => _p.textSecondaryDark;
  static Color get textTertiaryDark => _p.textTertiaryDark;
  static Color get borderDark => _p.borderDark;
  static Color get dividerDark => _p.dividerDark;

  // ─── Semantic ─────────────────────────────────────────────────────────────
  static const Color success = Color(0xFF22C55E);
  static const Color warning = Color(0xFFFFB347);
  static const Color error = Color(0xFFEF4444);
  static const Color info = Color(0xFF0EA5E9);
  
  static const Color badgeAI = Color(0xFF0EA5E9);
  static const Color badgeHuman = Color(0xFF22C55E);
  static const Color badgeBot = Color(0xFF8B5CF6);
  static const Color badgeVerified = Color(0xFF0EA5E9);

  // ─── Gradients ──────────────────────────────────────────────────────────
  static List<Color> get primaryGradient => [_p.primary, _p.primaryLight];
  static const List<Color> aiGradient = [Color(0xFF0EA5E9), Color(0xFF8B5CF6)];
  static List<Color> get warmGradient => [_p.primary, _p.secondary];
}

class AppTheme {
  static ThemeData get lightTheme => _buildTheme(Brightness.light);
  static ThemeData get darkTheme => _buildTheme(Brightness.dark);

  static ThemeData _buildTheme(Brightness brightness) {
    final bool isDark = brightness == Brightness.dark;
    // The Skills design (Settings → Design; owner, 2026-12-12), made with the design skills: Material 3's own
    // shapes (left-aligned titles, filled fields, 8 dp chips, 28 dp dialogs and sheets), tonal surfaces instead of
    // hairlines on dark, and buttons that tighten their corners while pressed. Original and Motion keep the theme
    // as it was.
    final bool skills = AltDesignController.design == AltDesign.skills;
    final ink = isDark ? AppColors.textDark : AppColors.navy;
    
    final colorScheme = ColorScheme.fromSeed(
      seedColor: AppColors.primary,
      brightness: brightness,
      primary: AppColors.primary,
      surface: isDark ? AppColors.surfaceDark : AppColors.surface,
      onSurface: isDark ? AppColors.textDark : AppColors.text,
      background: isDark ? AppColors.backgroundDark : AppColors.background,
      error: AppColors.error,
    );

    final baseTextTheme = isDark 
        ? GoogleFonts.interTextTheme().apply(bodyColor: AppColors.textDark, displayColor: AppColors.textDark)
        : GoogleFonts.interTextTheme().apply(bodyColor: AppColors.text, displayColor: AppColors.text);

    return ThemeData(
      useMaterial3: true,
      brightness: brightness,
      colorScheme: colorScheme,
      scaffoldBackgroundColor: isDark ? AppColors.backgroundDark : AppColors.background,
      cardColor: isDark ? AppColors.surfaceDark : AppColors.surface,
      dividerColor: isDark ? AppColors.dividerDark : AppColors.divider,
      hintColor: isDark ? AppColors.textSecondaryDark : AppColors.textSecondary,
      
      textTheme: baseTextTheme.copyWith(
        displayMedium: GoogleFonts.inter(fontWeight: FontWeight.w800, color: isDark ? AppColors.textDark : AppColors.navy, letterSpacing: skills ? -1.2 : null),
        headlineMedium: GoogleFonts.inter(fontWeight: FontWeight.w700, color: isDark ? AppColors.textDark : AppColors.navy, letterSpacing: skills ? -0.6 : null),
        titleLarge: GoogleFonts.inter(fontWeight: skills ? FontWeight.w700 : FontWeight.w600, color: isDark ? AppColors.textDark : AppColors.text, letterSpacing: skills ? -0.3 : null),
        bodyLarge: GoogleFonts.inter(fontSize: 16, color: isDark ? AppColors.textDark : AppColors.text),
        bodyMedium: GoogleFonts.inter(fontSize: 14, color: isDark ? AppColors.textSecondaryDark : AppColors.textSecondary),
      ),

      appBarTheme: AppBarTheme(
        backgroundColor: isDark ? AppColors.backgroundDark : AppColors.surface,
        elevation: 0,
        scrolledUnderElevation: skills ? 0 : null,
        surfaceTintColor: skills ? Colors.transparent : null,
        centerTitle: !skills,
        titleTextStyle: GoogleFonts.inter(fontSize: skills ? 20 : 18, fontWeight: FontWeight.w700, letterSpacing: skills ? -0.3 : null, color: isDark ? AppColors.textDark : AppColors.navy),
        iconTheme: IconThemeData(color: isDark ? AppColors.textDark : AppColors.navy),
      ),

      cardTheme: CardThemeData(
        color: isDark ? AppColors.surfaceDark : AppColors.surface,
        elevation: 0,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(16),
          side: skills && isDark ? BorderSide.none : BorderSide(color: isDark ? AppColors.borderDark : AppColors.border),
        ),
      ),

      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: isDark ? AppColors.surfaceDark : AppColors.divider,
        border: OutlineInputBorder(borderRadius: BorderRadius.circular(14), borderSide: isDark && !skills ? BorderSide(color: AppColors.borderDark) : BorderSide.none),
        enabledBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(14), borderSide: isDark && !skills ? BorderSide(color: AppColors.borderDark) : BorderSide.none),
        focusedBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(14), borderSide: BorderSide(color: AppColors.primary, width: skills ? 2 : 1.5)),
        hintStyle: TextStyle(color: isDark ? AppColors.textSecondaryDark : AppColors.textSecondary),
        labelStyle: TextStyle(color: isDark ? AppColors.textSecondaryDark : AppColors.textSecondary),
      ),

      elevatedButtonTheme: ElevatedButtonThemeData(
        style: _morph(skills, ElevatedButton.styleFrom(
          backgroundColor: AppColors.primary,
          foregroundColor: Colors.white,
          minimumSize: Size(double.infinity, skills ? 52 : 54),
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
          elevation: 0,
          textStyle: GoogleFonts.inter(fontWeight: FontWeight.w600, fontSize: 16),
        )),
      ),
      filledButtonTheme: FilledButtonThemeData(style: _morph(skills, FilledButton.styleFrom(textStyle: GoogleFonts.inter(fontWeight: FontWeight.w600, fontSize: 15)))),
      outlinedButtonTheme: OutlinedButtonThemeData(style: _morph(skills, OutlinedButton.styleFrom())),
      chipTheme: skills ? ChipThemeData(shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)), side: BorderSide.none) : null,
      dialogTheme: skills ? DialogThemeData(shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(28)), surfaceTintColor: Colors.transparent) : null,
      bottomSheetTheme: skills
          ? const BottomSheetThemeData(showDragHandle: true, surfaceTintColor: Colors.transparent, shape: RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(28))))
          : null,
      snackBarTheme: skills
          ? SnackBarThemeData(behavior: SnackBarBehavior.floating, shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)), insetPadding: const EdgeInsets.fromLTRB(16, 0, 16, 16))
          : null,
      listTileTheme: skills ? ListTileThemeData(iconColor: isDark ? AppColors.textSecondaryDark : AppColors.textSecondary, titleTextStyle: GoogleFonts.inter(fontSize: 15, fontWeight: FontWeight.w600, color: ink)) : null,
      
      tabBarTheme: TabBarThemeData(
        indicatorSize: skills ? TabBarIndicatorSize.label : null,
        dividerColor: skills ? Colors.transparent : null,
        labelColor: AppColors.primary,
        unselectedLabelColor: isDark ? AppColors.textSecondaryDark : AppColors.textSecondary,
        indicatorColor: AppColors.primary,
      ),
    );
  }

  /// Skills: a pill at rest that tightens to 12 dp corners while pressed (Material 3 Expressive's shape change),
  /// animated by Material itself. Other designs keep [base] as it is.
  static ButtonStyle _morph(bool skills, ButtonStyle base) => skills
      ? ButtonStyle(
          shape: WidgetStateProperty.resolveWith((s) => s.contains(WidgetState.pressed) ? RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)) : const StadiumBorder()),
          animationDuration: const Duration(milliseconds: 160),
        ).merge(base)
      : base;
}
