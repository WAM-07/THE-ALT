import 'package:alt_account/alt_account.dart';
import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../../../core/alt/ai_api.dart';
import '../../../core/alt/alt_photo.dart';
import '../../../core/alt/alt_session.dart';
import '../../../core/theme/ds.dart';
import '../../../shared/ui/theme_picker.dart';
import '../../../shared/ui/ui.dart';
import '../../consent_engine/screens/consent_screen.dart';

/// Settings (owner, 2026-12-05: opened from the gear on You): the ALT account, privacy, notifications, the other
/// ALT apps, the look, and signing out. Everything about the AI itself lives on You and in Studio.
class SettingsScreen extends StatelessWidget {
  const SettingsScreen({super.key});

  Future<void> _open(BuildContext context, AltPlatform app) async {
    try {
      if (!await altHandoff.open(app) && context.mounted) toast(context, '${app.label} is not installed on this device.');
    } on AltApiException catch (e) {
      if (context.mounted) toast(context, e.message);
    }
  }

  Future<void> _signOut(BuildContext context) async {
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Sign out of ALTER?'),
        content: const Text('Your AI and its data stay safe in your ALT account.'),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Cancel')),
          TextButton(onPressed: () => Navigator.pop(ctx, true), child: Text('Sign out', style: Ds.button.copyWith(color: Ds.rose, fontSize: 14))),
        ],
      ),
    );
    if (ok != true) return;
    await altAccount.signOut();
    if (context.mounted) context.go('/auth');
  }

  @override
  Widget build(BuildContext context) {
    return AltPage(appBar: topBar(context, title: 'Settings'), bottomInset: 40, children: [
      ValueListenableBuilder<AltUser?>(
        valueListenable: altAccount.currentUser,
        builder: (context, user, _) {
          final picture = user?.avatarFor(AltPlatform.alter);
          final url = picture == null ? null : media(picture);
          return Glass(
            onTap: () => context.push('/account'),
            child: Row(children: [
              // Tap the picture to change it (everywhere, or only in ALTER).
              GestureDetector(
                onTap: () => showAltPicturePicker(context, client: altAccount, pickPhoto: pickAltPhoto),
                child: Container(
                width: 56,
                height: 56,
                clipBehavior: Clip.antiAlias,
                decoration: BoxDecoration(shape: BoxShape.circle, color: Ds.glassStrong, border: Border.all(color: Ds.hairlineStrong)),
                child: url != null
                    ? Image.network(url, fit: BoxFit.cover)
                    : Center(child: Text((user?.displayName.isNotEmpty ?? false) ? user!.displayName[0].toUpperCase() : '·', style: Ds.title2)),
                ),
              ),
              const SizedBox(width: 14),
              Expanded(
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Text(user?.displayName ?? '', style: Ds.headline),
                  const SizedBox(height: 2),
                  Text('@${user?.handle ?? ''}${user?.email != null ? ' · ${user!.email}' : ''}', maxLines: 1, overflow: TextOverflow.ellipsis, style: Ds.caption),
                  const SizedBox(height: 8),
                  Wrap(spacing: 6, runSpacing: 6, children: [
                    if (user?.twoFactorEnabled ?? false) Pill('2FA on', color: Ds.mint, icon: Icons.lock_rounded) else Pill('2FA off', color: Ds.amber, icon: Icons.lock_open_rounded),
                    if (user?.primaryWallet != null) Pill(user!.primaryWallet!.short, color: Ds.sky, icon: Icons.account_balance_wallet_outlined),
                  ]),
                ]),
              ),
              Icon(Icons.chevron_right_rounded, color: Ds.textTertiary),
            ]),
          );
        },
      ),
      const SectionLabel('Account'),
      Group(children: [
        ListRow(icon: Icons.shield_outlined, title: 'Security', subtitle: 'Password, two-factor, devices and wallets', onTap: () => context.push('/account')),
        ListRow(
          icon: Icons.privacy_tip_outlined,
          color: Ds.mint,
          title: 'Privacy & consent',
          subtitle: 'What your AI may do with your data',
          onTap: () => Navigator.of(context, rootNavigator: true).push(MaterialPageRoute(builder: (_) => const ConsentScreen())),
        ),
        ListRow(
          icon: Icons.notifications_none_rounded,
          color: Ds.amber,
          title: 'Notifications',
          subtitle: 'ALTER’s alerts, and every ALT app’s',
          trailing: ValueListenableBuilder<int>(
            valueListenable: altInbox.badge,
            builder: (context, n, _) => Row(mainAxisSize: MainAxisSize.min, children: [
              if (n > 0) Pill('$n new', color: Ds.rose),
              Icon(Icons.chevron_right_rounded, color: Ds.textTertiary),
            ]),
          ),
          onTap: () => context.push('/inbox'),
        ),
      ]),
      const SectionLabel('Across ALT'),
      Group(children: [
        // Not on this phone yet: ALTER downloads and installs it (owner, 2026-12-12).
        FutureBuilder<bool>(
          future: altAppInstalled(AltPlatform.altera),
          builder: (context, installed) => ListRow(
            icon: Icons.forum_outlined,
            color: Ds.sky,
            title: installed.data == false ? 'Get ALTERA' : 'Open ALTERA',
            subtitle: installed.data == false ? 'Download it from ALT and install it' : 'Signed in automatically',
            onTap: () => openOrGetAltApp(context, client: altAccount, handoff: altHandoff, app: AltPlatform.altera),
          ),
        ),
        ListRow(icon: Icons.storefront_outlined, color: Ds.amber, title: 'Open ALTAR', subtitle: 'Signed in automatically', onTap: () => _open(context, AltPlatform.altar)),
      ]),
      const SectionLabel('Advanced'),
      Group(children: [
        ListRow(icon: Icons.palette_outlined, color: Ds.iris, title: 'Theme', subtitle: '${Ds.palette.name} colours', onTap: () => showThemePicker(context)),
        // Elements, not colours (owner, 2026-12-12): Original, Motion or Skills, so a newer design can be swapped back.
        ListRow(icon: Icons.dashboard_customize_outlined, color: Ds.sky, title: 'Design', subtitle: Ds.design.label, onTap: () => showAltDesignPicker(context)),
        ValueListenableBuilder<bool>(
          valueListenable: AltBrand.classic,
          builder: (context, classic, _) => ListRow(
            icon: Icons.hexagon_outlined,
            title: 'ALT mark',
            subtitle: classic ? 'Classic: three bars' : 'Logo: the hexagon',
            trailing: Switch.adaptive(value: classic, onChanged: AltBrand.setClassic),
            onTap: () => AltBrand.setClassic(!classic),
          ),
        ),
      ]),
      const SizedBox(height: 24),
      Group(children: [ListRow(icon: Icons.logout_rounded, title: 'Sign out', danger: true, onTap: () => _signOut(context))]),
      const SizedBox(height: 22),
      Center(child: Text('ALTER · part of The ALT Ecosystem', style: Ds.caption.copyWith(color: Ds.textTertiary))),
    ]);
  }
}
