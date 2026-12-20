import 'package:alt_account/alt_account.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'theme/app_theme.dart';
import 'router/app_router.dart';

import 'providers/auth_provider.dart';
import 'providers/theme_provider.dart';

class AlteraApp extends ConsumerStatefulWidget {
  const AlteraApp({super.key});

  @override
  ConsumerState<AlteraApp> createState() => _AlteraAppState();
}

class _AlteraAppState extends ConsumerState<AlteraApp> {
  final _messengerKey = GlobalKey<ScaffoldMessengerState>();

  @override
  void initState() {
    super.initState();
    AlteraPaletteController.current.addListener(_repaintAll);
    // Opened from ALTER or ALTAR with "Open in ALTERA": sign in as the same ALT account, no password.
    ref.read(authServiceProvider).handoff.listen(
      onSignedIn: (user) async {
        final result = await ref.read(authStateProvider.notifier).adoptSession();
        if (result.success) {
          ref.read(routerProvider).go('/feed');
          _messengerKey.currentState?.showSnackBar(SnackBar(content: Text('Signed in as @${user.handle}')));
        }
      },
      onError: (e) => _messengerKey.currentState?.showSnackBar(SnackBar(content: Text(e.message))),
      // A link ALTERA didn't ask for: show whose account it is and wait for the person to agree.
      confirm: (who) async {
        BuildContext? ctx;
        for (var i = 0; i < 40 && (ctx = ref.read(routerProvider).routerDelegate.navigatorKey.currentContext) == null; i++) {
          await Future<void>.delayed(const Duration(milliseconds: 250));
        }
        if (ctx == null || !ctx.mounted) return false;
        return showAltHandoffConfirmSheet(ctx, client: ref.read(authServiceProvider).alt, who: who);
      },
    );
    final auth = ref.read(authServiceProvider);
    // The sign-in card lists the accounts used here, however they signed in.
    AltKnownAccounts.instance.track(auth.alt);
    // Pushes while ALTERA is closed (only when built with Firebase) open where their link says (a message opens
    // Messages); without one, the notifications.
    // New builds of ALTERA, offered at the top of the app.
    auth.updater.start();
    AltPush(auth.alt).start(
      onOpen: (link) => openAlteraNotificationLink(ref.read(routerProvider), auth, link),
    );
    // "Continue with ALTERA" in ALTER: ask the person here, then sign ALTER in.
    answerAltSignInRequests(
      auth.handoff,
      context: () => ref.read(routerProvider).routerDelegate.navigatorKey.currentContext,
      onMessage: (m) => _messengerKey.currentState?.showSnackBar(SnackBar(content: Text(m))),
    );
  }

  @override
  void dispose() {
    AlteraPaletteController.current.removeListener(_repaintAll);
    super.dispose();
  }

  /// Screens read ALTERA's colours (AppColors) as they build, and not all of them depend on the Theme, so a new
  /// palette rebuilds every widget once, after the new theme is in place. Where the person is in the app stays.
  void _repaintAll() {
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      void mark(Element e) {
        e.markNeedsBuild();
        e.visitChildren(mark);
      }

      (context as Element).visitChildren(mark);
    });
  }

  @override
  Widget build(BuildContext context) {
    final router = ref.watch(routerProvider);
    final themeMode = ref.watch(themeProvider);

    // A new design (Settings → Design) or theme (Settings → Theme) rebuilds the app's look. A light or dark
    // palette decides the mode itself; Original follows the Light Mode switch.
    return ValueListenableBuilder<AlteraPalette>(
      valueListenable: AlteraPaletteController.current,
      builder: (context, palette, _) => ValueListenableBuilder<AltDesign>(
      valueListenable: AltDesignController.current,
      builder: (context, design, _) => MaterialApp.router(
      title: 'ALTERA',
      debugShowCheckedModeBanner: false,
      scaffoldMessengerKey: _messengerKey,
      theme: AppTheme.lightTheme,
      darkTheme: AppTheme.darkTheme,
      themeMode: palette.mode ?? themeMode,
      routerConfig: router,
      // Biometric unlock, when turned on in the Account Center; then ALT's policies, when there is one to agree to.
      builder: (context, child) => AltAppLockGate(
        client: ref.read(authServiceProvider).alt,
        child: AltUpdateBanner(
          updater: ref.read(authServiceProvider).updater,
          appName: 'ALTERA',
child: AltPolicyGate(client: ref.read(authServiceProvider).alt, child: child ?? const SizedBox.shrink()),
        ),
      ),
    ),
    ),
    );
  }
}
