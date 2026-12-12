import 'package:alt_account/alt_account.dart';
import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../../core/alt/alt_photo.dart';
import '../../core/alt/alt_session.dart';
import '../../features/ai_messages/ai_messages_screen.dart';
import '../../features/ai_messages/ai_thread_screen.dart';
import '../../features/ai_profile/screens/ai_profile_screen.dart';
import '../../features/alt_chat/chat_room_screen.dart';
import '../../features/alt_chat/chats_screen.dart';
import '../../features/ai_profile/screens/memories_screen.dart';
import '../../features/ai_profile/screens/versions_screen.dart';
import '../../features/auth/screens/auth_screen.dart';
import '../../features/onboarding/screens/onboarding_screen.dart';
import '../../features/settings/screens/creator_panel_screen.dart';
import '../../features/settings/screens/settings_screen.dart';
import '../../features/studio/studio_screen.dart';
import '../../features/training_manager/screens/readiness_screen.dart';
import '../../features/your_ais/account_ai_screen.dart';
import '../../features/your_ais/talk_screen.dart';
import '../../features/you/you_screen.dart';
import '../../features/your_ais/your_ais_screen.dart';
import '../ui/ui.dart';
import '../widgets/offline_screen.dart';
import 'scaffold_with_nav_bar.dart';

final GlobalKey<NavigatorState> _rootNavigatorKey = GlobalKey<NavigatorState>(debugLabel: 'root');

/// Signed out → sign in. Signed in without an AI → onboarding creates one. Otherwise the app.
String? _guard(BuildContext context, GoRouterState state) {
  final loc = state.matchedLocation;
  if (!altSessionReady.value) return loc == '/splash' ? null : '/splash';
  if (!altAccount.isSignedIn) return loc == '/auth' ? null : '/auth';
  switch (aiPhase.value) {
    case AiPhase.unknown:
    case AiPhase.loading:
      return loc == '/splash' ? null : '/splash';
    case AiPhase.error:
      return loc == '/offline' || loc == '/account' ? null : '/offline';
    case AiPhase.none:
      // Without an AI of their own, someone may still rent or subscribe to one: show those first.
      if ((accountAis.value ?? const []).isNotEmpty) {
        const open = {'/yours', '/onboarding', '/account', '/inbox'};
        return open.contains(loc) || loc.startsWith('/talk/') || loc.startsWith('/held/') ? null : '/yours';
      }
      return loc == '/onboarding' || loc == '/account' ? null : '/onboarding';
    case AiPhase.exists:
      // ALTER opens on Chat, like a messenger (owner, 2026-12-05).
      if (loc == '/auth' || loc == '/splash' || loc == '/' || loc == '/onboarding' || loc == '/offline') return '/chats';
      return null;
  }
}

final goRouter = GoRouter(
  navigatorKey: _rootNavigatorKey,
  initialLocation: '/splash',
  // Re-run the guard on sign-in/out and once the person's AI has been loaded.
  refreshListenable: Listenable.merge([altAccount.currentUser, altSessionReady, aiPhase, accountAis]),
  redirect: _guard,
  routes: [
    GoRoute(path: '/', builder: (context, state) => const SizedBox.shrink()),
    GoRoute(
      path: '/splash',
      builder: (context, state) => Backdrop(
        intensity: 0.9,
        child: Center(
          child: const AlterMark(size: 96, animated: true),
        ),
      ),
    ),
    GoRoute(path: '/auth', builder: (context, state) => const AuthScreen()),
    GoRoute(path: '/onboarding', builder: (context, state) => const OnboardingScreen()),
    // The ALT Account Center (shared with ALTERA and ALTAR).
    GoRoute(
      path: '/account',
      parentNavigatorKey: _rootNavigatorKey,
      builder: (context, state) => AltAccountCenterScreen(
        client: altAccount,
        handoff: altHandoff,
        onSignedOut: () => context.go('/auth'),
        pickPhoto: pickAltPhoto,
      ),
    ),
    GoRoute(path: '/offline', builder: (context, state) => const OfflineScreen()),
    // Where things used to be (links in notifications and older builds keep working).
    GoRoute(path: '/home', redirect: (context, state) => '/you'),
    GoRoute(path: '/chat', redirect: (context, state) => '/studio?tab=test'),
    GoRoute(path: '/dataset', redirect: (context, state) => '/studio?tab=teach'),
    GoRoute(path: '/training', redirect: (context, state) => '/studio?tab=train'),
    // Settings, from the gear on You.
    GoRoute(path: '/settings', parentNavigatorKey: _rootNavigatorKey, builder: (context, state) => const SettingsScreen()),
    // The personal AI's profile, memories and versions.
    GoRoute(
      path: '/ai',
      parentNavigatorKey: _rootNavigatorKey,
      builder: (context, state) => const AiProfileScreen(),
      routes: [
        GoRoute(path: 'memories', parentNavigatorKey: _rootNavigatorKey, builder: (context, state) => const MemoriesScreen()),
        GoRoute(path: 'versions', parentNavigatorKey: _rootNavigatorKey, builder: (context, state) => const VersionsScreen()),
        GoRoute(path: 'readiness', parentNavigatorKey: _rootNavigatorKey, builder: (context, state) => const ReadinessScreen()),
      ],
    ),
    // Every AI on the ALT account, and talking to the ones the person rents or subscribes to.
    GoRoute(path: '/yours', parentNavigatorKey: _rootNavigatorKey, builder: (context, state) => const YourAisScreen()),
    GoRoute(path: '/creator', parentNavigatorKey: _rootNavigatorKey, builder: (context, state) => const CreatorPanelScreen()),
    GoRoute(path: '/ai-messages', parentNavigatorKey: _rootNavigatorKey, builder: (context, state) => const AiMessagesScreen()),
    GoRoute(path: '/ai-messages/:threadId', parentNavigatorKey: _rootNavigatorKey, builder: (context, state) => AiThreadScreen(threadId: state.pathParameters['threadId']!)),
    GoRoute(path: '/held/:id', parentNavigatorKey: _rootNavigatorKey, builder: (context, state) => AccountAiScreen(aiId: state.pathParameters['id']!)),
    GoRoute(path: '/talk/:id', parentNavigatorKey: _rootNavigatorKey, builder: (context, state) => TalkScreen(aiId: state.pathParameters['id']!)),
    // The ALT inbox, shared by every ALT app (Module 2).
    GoRoute(
      path: '/inbox',
      parentNavigatorKey: _rootNavigatorKey,
      builder: (context, state) => AltInboxScreen(
        inbox: altInbox,
        updater: altUpdater,
        // ALTER's own screens here; Help & support, appeals and the rules (ALT account screens);
        // ALTAR's pages on its website; ALTERA opened, signed in.
        onOpen: (n) => openAltLink(
          context,
          link: n.link,
          client: altAccount,
          goInApp: openAlterPath,
          openAccount: () => context.push('/account'),
          openOtherApp: openAltAppOrSite(altAccount, altHandoff),
        ),
      ),
    ),
    StatefulShellRoute.indexedStack(
      builder: (context, state, navigationShell) => ScaffoldWithNavBar(navigationShell: navigationShell),
      branches: [
        // Chat: people (ALT Chat, with AI tagging), your AIs and the AIs you rent. ALTER opens here.
        StatefulShellBranch(routes: [
          GoRoute(
            path: '/chats',
            builder: (context, state) => const ChatsScreen(),
            routes: [GoRoute(path: ':id', parentNavigatorKey: _rootNavigatorKey, builder: (context, state) => ChatRoomScreen(chatId: state.pathParameters['id']!))],
          ),
        ]),
        // Studio: test, teach and train your AI.
        StatefulShellBranch(routes: [
          GoRoute(path: '/studio', builder: (context, state) => StudioScreen(tab: StudioScreen.tabOf(state.uri.queryParameters['tab']))),
        ]),
        // You: your profile and your AI; Settings behind the gear.
        StatefulShellBranch(routes: [GoRoute(path: '/you', builder: (context, state) => const YouScreen())]),
      ],
    ),
  ],
);

/// Opens one of ALTER's own paths from a notification link: a tab (or where one used to be) is switched to;
/// anything else opens on top.
void openAlterPath(String path) {
  const tabs = {'/chats', '/studio', '/you', '/home', '/chat', '/dataset', '/training'};
  tabs.contains(Uri.parse(path).path) ? goRouter.go(path) : goRouter.push(path);
}
