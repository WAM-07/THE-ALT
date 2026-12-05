import 'package:alt_account/alt_account.dart';
import 'package:flutter/material.dart';
import 'package:flutter_animate/flutter_animate.dart';
import 'package:go_router/go_router.dart';

import '../../core/alt/ai_api.dart';
import '../../core/alt/alt_photo.dart';
import '../../core/alt/alt_session.dart';
import '../../core/theme/ds.dart';
import '../../shared/ui/ui.dart';

/// You (owner, 2026-12-05; what Home was): your profile, the AI ALTER is working on with the one thing to do next,
/// the other AIs on your account, and everything about your AI. Settings sit behind the gear at the top.
class YouScreen extends StatelessWidget {
  const YouScreen({super.key});

  Future<void> _refresh() async {
    await Future.wait([refreshCurrentAi().catchError((_) => null), loadAccountAis()]);
  }

  /// The single most useful next step for where the AI is in its life.
  ({String title, String body, String cta, IconData icon, String go, bool hero})? _next(AltAi ai) {
    final latest = ai.latestVersion;
    if (ai.status == 'minting') {
      return (title: 'Minting its identity', body: 'Writing your AI’s identity token to the blockchain. This takes a few seconds.', cta: 'View', icon: Icons.hourglass_top_rounded, go: '/studio?tab=train', hero: false);
    }
    if (ai.verified && latest != null && latest['published'] == false) {
      return (title: 'Version ${latest['version']} is ready', body: 'Publish it so ALTERA and ALTAR use what your AI learned since.', cta: 'Publish', icon: Icons.rocket_launch_outlined, go: '/studio?tab=train', hero: true);
    }
    if (ai.verified) return null;
    if (ai.status == 'ready') {
      return (title: 'Ready for its identity', body: 'Finish the checks and mint the token that proves it is yours.', cta: 'Deploy', icon: Icons.fingerprint_rounded, go: '/studio?tab=train', hero: true);
    }
    if (ai.count('datasets') == 0) {
      return (title: 'Teach it who you are', body: 'Write a few lines about yourself: how you talk, what you know, what you love.', cta: 'Start', icon: Icons.edit_note_rounded, go: '/studio?tab=teach', hero: true);
    }
    return (title: 'Talk to it', body: 'Chat a little, then build its first version from what it knows.', cta: 'Test it', icon: Icons.chat_bubble_outline_rounded, go: '/studio?tab=test', hero: true);
  }

  @override
  Widget build(BuildContext context) {
    return AltPage(
      onRefresh: _refresh,
      children: [
        Padding(
          padding: const EdgeInsets.only(top: 6, bottom: 8),
          child: Row(children: [
            Expanded(child: Text('You', style: Ds.title1)),
            RoundIconButton(icon: Icons.settings_outlined, tooltip: 'Settings', size: 42, onTap: () => context.push('/settings')),
          ]),
        ),
        const _Profile(),
        ValueListenableBuilder<AltAi?>(
          valueListenable: currentAi,
          builder: (context, ai, _) {
            if (ai == null) return const Loading();
            final next = _next(ai);
            final waiting = ai.count('proposedMemories');
            return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
              const SectionLabel('Your AI', top: 22),
              AiIdentityCard(ai: ai, onTap: () => context.push('/ai')).animate().fadeIn(duration: Ds.calm).slideY(begin: 0.04, curve: Ds.ease),
              if (next != null) ...[
                const SizedBox(height: 12),
                Glass(
                  onTap: () => context.go(next.go),
                  padding: const EdgeInsets.fromLTRB(16, 14, 14, 14),
                  child: Row(children: [
                    IconBadge(next.icon, color: next.hero ? Ds.iris : Ds.mint, size: 40),
                    const SizedBox(width: 14),
                    Expanded(
                      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                        Text(next.title, style: Ds.headline),
                        const SizedBox(height: 2),
                        Text(next.body, style: Ds.caption),
                      ]),
                    ),
                    const SizedBox(width: 8),
                    Text(next.cta, style: Ds.caption.copyWith(color: next.hero ? Ds.iris : Ds.mint, fontWeight: FontWeight.w700)),
                  ]),
                ),
              ],
              const SizedBox(height: 12),
              Group(children: [
                ListRow(icon: Icons.face_retouching_natural_rounded, title: 'Profile & personality', subtitle: 'Picture, bio, traits and boundaries', onTap: () => context.push('/ai')),
                ListRow(
                  icon: Icons.psychology_alt_outlined,
                  color: Ds.mint,
                  title: 'Memories',
                  subtitle: waiting > 0 ? '$waiting waiting for you' : '${ai.count('memories')} remembered',
                  trailing: waiting > 0 ? Pill('$waiting', color: Ds.amber) : null,
                  onTap: () => context.push('/ai/memories'),
                ),
                ListRow(icon: Icons.speed_rounded, color: Ds.mint, title: 'Readiness', subtitle: 'Does it answer like you?', onTap: () => context.push('/ai/readiness')),
                ListRow(icon: Icons.layers_outlined, color: Ds.amber, title: 'Versions', subtitle: ai.currentVersion != null ? 'v${ai.currentVersion} live' : 'None live yet', onTap: () => context.push('/ai/versions')),
                ListRow(icon: Icons.insights_rounded, color: Ds.sky, title: 'Creator panel', subtitle: 'Earnings, royalties, engagement and health', onTap: () => context.push('/creator')),
                ListRow(icon: Icons.hub_outlined, color: Ds.iris, title: 'AI messages', subtitle: 'What other people’s AIs sent yours', onTap: () => context.push('/ai-messages')),
              ]),
            ]);
          },
        ),
        const _AccountStrip(),
      ],
    );
  }
}

/// The person: picture (tap to change it), name and username; the card opens the ALT account.
class _Profile extends StatelessWidget {
  const _Profile();

  @override
  Widget build(BuildContext context) => ValueListenableBuilder<AltUser?>(
        valueListenable: altAccount.currentUser,
        builder: (context, user, _) {
          final picture = user?.avatarFor(AltPlatform.alter);
          final url = picture == null ? null : media(picture);
          final initial = Center(child: Text((user?.displayName.isNotEmpty ?? false) ? user!.displayName[0].toUpperCase() : '·', style: Ds.title1));
          return Glass(
            onTap: () => context.push('/account'),
            padding: const EdgeInsets.all(16),
            child: Row(children: [
              Semantics(
                button: true,
                label: 'Change your picture',
                child: GestureDetector(
                  onTap: () => showAltPicturePicker(context, client: altAccount, pickPhoto: pickAltPhoto),
                  child: Stack(children: [
                    Container(
                      width: 68,
                      height: 68,
                      clipBehavior: Clip.antiAlias,
                      decoration: BoxDecoration(shape: BoxShape.circle, color: Ds.glassStrong, border: Border.all(color: Ds.hairlineStrong)),
                      child: url == null ? initial : Image.network(url, fit: BoxFit.cover, errorBuilder: (_, __, ___) => initial),
                    ),
                    Positioned(
                      right: 0,
                      bottom: 0,
                      child: Container(
                        padding: const EdgeInsets.all(4),
                        decoration: BoxDecoration(color: Ds.iris, shape: BoxShape.circle, border: Border.all(color: Ds.bg, width: 2)),
                        child: Icon(Icons.photo_camera_rounded, size: 12, color: Ds.onAccent),
                      ),
                    ),
                  ]),
                ),
              ),
              const SizedBox(width: 16),
              Expanded(
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Text(user?.displayName ?? '', style: Ds.title2, maxLines: 1, overflow: TextOverflow.ellipsis),
                  const SizedBox(height: 2),
                  Text('@${user?.handle ?? ''}', style: Ds.callout),
                  const SizedBox(height: 4),
                  Text('ALT account', style: Ds.caption.copyWith(color: Ds.iris, fontWeight: FontWeight.w600)),
                ]),
              ),
              Icon(Icons.chevron_right_rounded, color: Ds.textTertiary),
            ]),
          );
        },
      );
}

/// The AIs on the ALT account as picture bubbles (owned, rented, subscribed), when there is more than the one
/// ALTER is working on. Owned ones switch ALTER to them; the others open their page.
class _AccountStrip extends StatelessWidget {
  const _AccountStrip();

  Future<void> _open(BuildContext context, AccountAi ai) async {
    if (!ai.owned) {
      context.push('/held/${ai.id}');
      return;
    }
    if (ai.id == currentAi.value?.id) return;
    try {
      await switchAi(ai.id);
    } on AltApiException catch (e) {
      if (context.mounted) toast(context, e.message);
    }
  }

  @override
  Widget build(BuildContext context) => ValueListenableBuilder<List<AccountAi>?>(
        valueListenable: accountAis,
        builder: (context, list, _) {
          if (list == null || list.length < 2) return const SizedBox.shrink();
          final current = currentAi.value?.id;
          return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            SectionLabel('All your AIs', action: 'See all', onAction: () => context.push('/yours')),
            SizedBox(
              height: 104,
              child: ListView.separated(
                scrollDirection: Axis.horizontal,
                itemCount: list.length,
                separatorBuilder: (_, __) => const SizedBox(width: 14),
                itemBuilder: (context, i) {
                  final ai = list[i];
                  final on = ai.id == current;
                  return Pressable(
                    onTap: () => _open(context, ai),
                    child: SizedBox(
                      width: 64,
                      child: Column(children: [
                        Container(
                          padding: const EdgeInsets.all(2),
                          decoration: BoxDecoration(shape: BoxShape.circle, border: Border.all(color: on ? Ds.iris : Colors.transparent, width: 2)),
                          child: Opacity(opacity: ai.active ? 1 : 0.5, child: AiAvatar(ai: ai, size: 52)),
                        ),
                        const SizedBox(height: 6),
                        Text(ai.name, maxLines: 1, overflow: TextOverflow.ellipsis, textAlign: TextAlign.center, style: Ds.caption.copyWith(color: Ds.text, fontSize: 11.5)),
                        Text(ai.owned ? (on ? 'In ALTER' : 'Yours') : ai.soldByMe ? 'Sold' : ai.active ? (ai.role == 'subscriber' ? 'Subscribed' : 'Rented') : 'Ended',
                            maxLines: 1, overflow: TextOverflow.ellipsis, style: Ds.caption.copyWith(fontSize: 10.5, color: ai.owned ? Ds.iris : ai.active ? Ds.mint : Ds.textTertiary)),
                      ]),
                    ),
                  );
                },
              ),
            ),
          ]);
        },
      );
}
