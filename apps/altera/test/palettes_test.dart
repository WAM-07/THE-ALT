import 'package:altera_app/theme/app_theme.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';

void main() {
  setUp(() async {
    SharedPreferences.setMockInitialValues({});
    await AlteraPaletteController.load();
  });

  test('Blush is the default, and AppColors follows it', () {
    expect(AlteraPaletteController.palette.id, 'blush');
    expect(AppColors.primary, AlteraPalettes.blush.primary);
    expect(AppColors.background, AlteraPalettes.blush.background);
  });

  test('a chosen theme re-colours AppColors and is remembered on the phone', () async {
    await AlteraPaletteController.set(AlteraPalettes.lilac);
    expect(AppColors.primary, AlteraPalettes.lilac.primary);

    AlteraPaletteController.current.value = AlteraPalettes.blush; // as if the app restarted
    await AlteraPaletteController.load();
    expect(AlteraPaletteController.palette.id, 'lilac');
  });

  test('an unknown saved theme falls back to Blush', () async {
    SharedPreferences.setMockInitialValues({'altera_palette': 'gone'});
    await AlteraPaletteController.load();
    expect(AlteraPaletteController.palette.id, 'blush');
  });

  test('only Original follows the Light Mode switch; Rosé Night is dark, the rest light', () {
    for (final p in AlteraPalettes.all) {
      final expected = switch (p.id) {
        'original' => null,
        'rose-night' => ThemeMode.dark,
        _ => ThemeMode.light,
      };
      expect(p.mode, expected, reason: p.name);
    }
    expect(AlteraPalettes.all.map((p) => p.id).toSet().length, AlteraPalettes.all.length);
  });

  test('status colours do not change with the theme', () async {
    final error = AppColors.error;
    await AlteraPaletteController.set(AlteraPalettes.roseNight);
    expect(AppColors.error, error);
    expect(AppColors.success, const Color(0xFF22C55E));
  });
}
