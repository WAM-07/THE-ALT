import 'package:alt_account/alt_account.dart';
import 'package:flutter/material.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'app.dart';
import 'config/app_config.dart';
import 'theme/palettes.dart';

void main() async {
  if (kDebugMode) print('🚀 ALTERA: Starting application...');
  WidgetsFlutterBinding.ensureInitialized();
  if (kDebugMode) print('🚀 ALTERA: Binding initialized.');

  // The public server, or the laptop demo over USB if the server does not answer (both fixed at build time).
  await AltServer.choose(primary: AppConfig.primaryUrl, fallback: AppConfig.fallbackUrl);
  // The design chosen on this phone (Settings → Design): Original, Motion or Skills.
  await AltDesignController.load();
  // The colours chosen on this phone (Settings → Preferences → Theme): Blush unless another was picked.
  await AlteraPaletteController.load();

  // Lock orientation to portrait
  await SystemChrome.setPreferredOrientations([
    DeviceOrientation.portraitUp,
    DeviceOrientation.portraitDown,
  ]);

  // Status bar style
  SystemChrome.setSystemUIOverlayStyle(
    const SystemUiOverlayStyle(
      statusBarColor: Colors.transparent,
      statusBarIconBrightness: Brightness.dark,
    ),
  );

  if (kDebugMode) print('🚀 ALTERA: Calling runApp...');
  runApp(
    const ProviderScope(
      child: AlteraApp(),
    ),
  );
}
