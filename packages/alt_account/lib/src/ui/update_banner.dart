import 'package:flutter/material.dart';

import '../updates.dart';

/// The update offer at the top of the app, over every screen (owner, 2026-12-05): Update → a progress bar →
/// Install → Android's installer. Put it in `MaterialApp.builder` around the app. Takes its colours from the app's
/// theme.
class AltUpdateBanner extends StatelessWidget {
  const AltUpdateBanner({super.key, required this.updater, required this.appName, required this.child});

  final AltUpdater updater;
  final String appName;
  final Widget child;

  @override
  Widget build(BuildContext context) => Stack(children: [
        child,
        Positioned(
          left: 0,
          right: 0,
          top: 0,
          child: ValueListenableBuilder<AltUpdateState>(
            valueListenable: updater.state,
            builder: (context, s, _) => AnimatedSwitcher(
              duration: const Duration(milliseconds: 320),
              switchInCurve: Curves.easeOutCubic,
              switchOutCurve: Curves.easeInCubic,
              transitionBuilder: (w, a) => SlideTransition(position: Tween(begin: const Offset(0, -1.2), end: Offset.zero).animate(a), child: w),
              child: s.phase == AltUpdatePhase.none ? const SizedBox(key: ValueKey('none')) : _Card(key: const ValueKey('card'), updater: updater, state: s, appName: appName),
            ),
          ),
        ),
      ]);
}

class _Card extends StatelessWidget {
  const _Card({super.key, required this.updater, required this.state, required this.appName});

  final AltUpdater updater;
  final AltUpdateState state;
  final String appName;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final scheme = theme.colorScheme;
    final text = theme.textTheme;
    final r = state.release;
    final mb = r == null ? '' : ' · ${(r.size / (1024 * 1024)).toStringAsFixed(0)} MB';
    final (IconData icon, String title, String body) = switch (state.phase) {
      AltUpdatePhase.available => (Icons.system_update_rounded, 'A new version of $appName', r?.notes?.trim().isNotEmpty == true ? r!.notes!.trim() : 'Tap Update to get it$mb.'),
      AltUpdatePhase.downloading => (Icons.downloading_rounded, 'Downloading the update… ${(state.progress * 100).round()}%', 'You can keep using $appName.'),
      AltUpdatePhase.ready => (Icons.install_mobile_rounded, 'Update ready to install', state.message ?? '$appName will close, update and be ready to open again.'),
      AltUpdatePhase.failed => (Icons.error_outline_rounded, 'Update not downloaded', state.message ?? 'Try again.'),
      AltUpdatePhase.none => (Icons.system_update_rounded, '', ''),
    };
    final (String? action, VoidCallback? onAction) = switch (state.phase) {
      AltUpdatePhase.available => ('Update', updater.download),
      AltUpdatePhase.ready => ('Install', updater.install),
      AltUpdatePhase.failed => ('Retry', updater.download),
      _ => (null, null),
    };
    return SafeArea(
      bottom: false,
      child: Padding(
        padding: const EdgeInsets.fromLTRB(10, 6, 10, 0),
        child: Material(
          color: scheme.surfaceContainerHigh,
          elevation: 6,
          shadowColor: Colors.black54,
          borderRadius: BorderRadius.circular(18),
          clipBehavior: Clip.antiAlias,
          child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(14, 12, 6, 12),
              child: Row(children: [
                Container(
                  width: 38,
                  height: 38,
                  decoration: BoxDecoration(color: scheme.primary.withValues(alpha: 0.16), shape: BoxShape.circle),
                  child: Icon(icon, color: scheme.primary, size: 21),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, mainAxisSize: MainAxisSize.min, children: [
                    Text(title, maxLines: 1, overflow: TextOverflow.ellipsis, style: text.titleSmall?.copyWith(color: scheme.onSurface, fontWeight: FontWeight.w700)),
                    const SizedBox(height: 2),
                    Text(body, maxLines: 2, overflow: TextOverflow.ellipsis, style: text.bodySmall?.copyWith(color: scheme.onSurfaceVariant)),
                  ]),
                ),
                if (action != null) ...[
                  const SizedBox(width: 8),
                  FilledButton(
                    onPressed: onAction,
                    style: FilledButton.styleFrom(visualDensity: VisualDensity.compact, padding: const EdgeInsets.symmetric(horizontal: 14)),
                    child: Text(action),
                  ),
                ],
                if (state.phase != AltUpdatePhase.downloading)
                  IconButton(tooltip: 'Later', visualDensity: VisualDensity.compact, icon: Icon(Icons.close_rounded, size: 20, color: scheme.onSurfaceVariant), onPressed: updater.dismiss)
                else
                  const SizedBox(width: 8),
              ]),
            ),
            if (state.phase == AltUpdatePhase.downloading) LinearProgressIndicator(value: state.progress, minHeight: 3, color: scheme.primary, backgroundColor: scheme.primary.withValues(alpha: 0.12)),
          ]),
        ),
      ),
    );
  }
}
