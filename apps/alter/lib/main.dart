import 'package:alt_account/alt_account.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'core/alt/alt_session.dart';
import 'core/alt/chat_api.dart';
import 'core/theme/app_theme.dart';
import 'core/theme/palettes.dart';
import 'shared/navigation/app_router.dart';
import 'core/storage/hive_setup.dart';

void main() async {
  WidgetsFlutterBinding.ensureInitialized();
  // The public server, or the laptop demo over USB if the server does not answer (both fixed at build time).
  await AltServer.choose(primary: AltConfig.primaryUrl, fallback: AltConfig.fallbackUrl);
  await HiveSetup.init();
  // The theme chosen on this phone (Profile → Advanced → Theme), before the first frame.
  await AlterThemeController.load();
  // The design chosen here (Profile → Advanced → Design): Original, Motion or Skills.
  await AltDesignController.load();
  // Which ALT mark to show (Profile → Advanced): the logo pack's hexagon or the classic bars.
  await AltBrand.load();
  // Loads the person's AI whenever someone signs in (and forgets it on sign-out).
  watchAltSession();
  runApp(const ProviderScope(child: AlterApp()));
  // Restores the ALT session in the background; the router shows a splash until it is done.
  restoreAltSession();
}

class AlterApp extends StatefulWidget {
  const AlterApp({super.key});

  @override
  State<AlterApp> createState() => _AlterAppState();
}

class _AlterAppState extends State<AlterApp> {
  final _messengerKey = GlobalKey<ScaffoldMessengerState>();

  /// A new theme: every screen reads its colours from `Ds`, so rebuild the whole tree (const widgets
  /// included), the way a hot reload does.
  void _retheme() {
    setState(() {});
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
  void dispose() {
    AlterThemeController.current.removeListener(_retheme);
    AltDesignController.current.removeListener(_retheme);
    super.dispose();
  }

  @override
  void initState() {
    super.initState();
    AlterThemeController.current.addListener(_retheme);
    AltDesignController.current.addListener(_retheme);
    // Opened from ALTERA or ALTAR with "Open in ALTER": sign in as the same ALT account.
    altHandoff.listen(
      onSignedIn: (user) {
        goRouter.go('/');
        _messengerKey.currentState?.showSnackBar(SnackBar(content: Text('Signed in as @${user.handle}')));
      },
      onError: (e) => _messengerKey.currentState?.showSnackBar(SnackBar(content: Text(e.message))),
      // A link ALTER didn't ask for: show whose account it is and wait for the person to agree.
      confirm: (who) async {
        BuildContext? ctx;
        for (var i = 0; i < 40 && (ctx = goRouter.routerDelegate.navigatorKey.currentContext) == null; i++) {
          await Future<void>.delayed(const Duration(milliseconds: 250));
        }
        if (ctx == null || !ctx.mounted) return false;
        return showAltHandoffConfirmSheet(ctx, client: altAccount, who: who);
      },
    );
    // The sign-in card lists the accounts used here, however they signed in.
    AltKnownAccounts.instance.track(altAccount);
    // Pushes while ALTER is closed (only when built with Firebase): tapping one opens what it is about (a chat, Studio…).
    altPush.start(onOpen: _openLink);
    altUpdater.start();
    // "Continue with ALTER" in ALTERA: ask the person here, then sign ALTERA in.
    answerAltSignInRequests(
      altHandoff,
      context: () => goRouter.routerDelegate.navigatorKey.currentContext,
      onMessage: (m) => _messengerKey.currentState?.showSnackBar(SnackBar(content: Text(m))),
    );
    // New notifications pop up wherever the person is in the app; a message shows who wrote and what (not while
    // that chat is open: it is already on screen).
    refreshChatUnread();
    altInbox.incoming.listen((n) {
      if (n.type.startsWith('chat.')) refreshChatUnread();
      final link = n.link;
      final here = goRouter.routerDelegate.currentConfiguration.uri.path;
      if (link != null && link.startsWith('alter://chats/') && here == '/${link.substring('alter://'.length)}') return;
      _messengerKey.currentState?.showSnackBar(SnackBar(
        content: Text(n.isMessage && n.body != null ? '${n.title}: ${n.body}' : n.title, maxLines: 2, overflow: TextOverflow.ellipsis),
        persist: false, // with an action, Flutter keeps a SnackBar until it is dismissed; this one should time out
        action: SnackBarAction(label: n.isMessage ? 'Open' : 'View', onPressed: () => _openLink(link)),
      ));
    });
  }

  /// Opens a notification's link (ALTER's screens, Help & support and appeals, the rules, ALTAR's website,
  /// ALTERA), or the inbox when it has none.
  void _openLink(String? link) {
    final context = goRouter.routerDelegate.navigatorKey.currentContext;
    if (context == null || AltLink.parse(link) == null) {
      goRouter.push('/inbox');
      return;
    }
    openAltLink(
      context,
      link: link,
      client: altAccount,
      goInApp: openAlterPath,
      openAccount: () => goRouter.push('/account'),
      openOtherApp: openAltAppOrSite(altAccount, altHandoff),
    );
  }

  @override
  Widget build(BuildContext context) {
    return MaterialApp.router(
      title: 'ALTER',
      debugShowCheckedModeBanner: false,
      scaffoldMessengerKey: _messengerKey,
      theme: AppTheme.lightTheme,
      darkTheme: AppTheme.darkTheme,
      themeMode: ThemeMode.dark,
      routerConfig: goRouter,
      // Biometric unlock, when turned on in the Account Center; then ALT's policies, when there is one to agree to.
      builder: (context, child) => AltAppLockGate(
        client: altAccount,
        child: AltUpdateBanner(updater: altUpdater, appName: 'ALTER', child: AltPolicyGate(client: altAccount, child: child ?? const SizedBox.shrink())),
      ),
    );
  }
}
