import 'package:flutter/material.dart';

import '../updates.dart';

/// The update offer at the top of the app, over every screen (owner, 2026-12-05): Update → a progress bar with the
/// sizes ("13.2 / 60.4 MB") and Pause → Install → Android's installer. Closing it (×) moves it to the notifications,
/// where [AltUpdateCard] shows it until it is installed (owner, 2026-12-12). Put it in `MaterialApp.builder` around
/// the app. Takes its colours from the app's theme.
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
              child: s.phase == AltUpdatePhase.none || s.hidden
                  ? const SizedBox(key: ValueKey('none'))
                  : SafeArea(
                      key: const ValueKey('card'),
                      bottom: false,
                      child: Padding(
                        padding: const EdgeInsets.fromLTRB(10, 6, 10, 0),
                        child: AltUpdateCard(updater: updater, state: s, appName: appName, onClose: updater.hide, raised: true),
                      ),
                    ),
            ),
          ),
        ),
      ]);
}

/// One update offer: what it is, how far the download got, and the next step. In the banner it has a close
/// button; in the notifications ([AltInboxScreen]) it stays until the update is installed.
class AltUpdateCard extends StatelessWidget {
  const AltUpdateCard({super.key, required this.updater, required this.state, required this.appName, this.onClose, this.raised = false});

  final AltUpdater updater;
  final AltUpdateState state;
  final String appName;

  /// Shows a close button ("Move to notifications").
  final VoidCallback? onClose;

  /// Floats over the app (the banner) rather than sitting in a list.
  final bool raised;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final scheme = theme.colorScheme;
    final text = theme.textTheme;
    final r = state.release;
    final size = r == null ? '' : '${(r.size / (1024 * 1024)).toStringAsFixed(1)} MB';
    final percent = '${(state.progress * 100).floor()}%';
    final (IconData icon, String title, String body) = switch (state.phase) {
      AltUpdatePhase.available => (
          Icons.system_update_rounded,
          'A new version of $appName',
          [if (r?.notes?.trim().isNotEmpty == true) r!.notes!.trim(), 'Version ${r?.version ?? ''} · $size'].join('\n'),
        ),
      AltUpdatePhase.downloading => (Icons.downloading_rounded, 'Downloading the $appName update', '${state.sizes} · $percent'),
      AltUpdatePhase.paused => (Icons.pause_circle_outline_rounded, 'Download paused', '${state.sizes} · $percent · resumes where it stopped'),
      AltUpdatePhase.ready => (Icons.install_mobile_rounded, 'Update ready to install', state.message ?? '$appName will close, update and be ready to open again.'),
      AltUpdatePhase.failed => (
          Icons.error_outline_rounded,
          'Update not downloaded',
          [state.message ?? 'Try again.', if (state.received > 0) '${state.sizes} kept'].join(' '),
        ),
      AltUpdatePhase.none => (Icons.system_update_rounded, '', ''),
    };
    final (String? action, IconData? actionIcon, VoidCallback? onAction) = switch (state.phase) {
      AltUpdatePhase.available => ('Update', Icons.download_rounded, updater.download),
      AltUpdatePhase.downloading => ('Pause', Icons.pause_rounded, updater.pause),
      AltUpdatePhase.paused => ('Resume', Icons.play_arrow_rounded, updater.download),
      AltUpdatePhase.ready => ('Install', Icons.install_mobile_rounded, updater.install),
      AltUpdatePhase.failed => (state.received > 0 ? 'Resume' : 'Retry', Icons.refresh_rounded, updater.download),
      _ => (null, null, null),
    };
    final busy = state.phase == AltUpdatePhase.downloading || state.phase == AltUpdatePhase.paused || (state.phase == AltUpdatePhase.failed && state.received > 0);
    final quiet = state.phase == AltUpdatePhase.downloading;
    const style = ButtonStyle(visualDensity: VisualDensity.compact, padding: WidgetStatePropertyAll(EdgeInsets.symmetric(horizontal: 14)));
    return Material(
      color: raised ? scheme.surfaceContainerHigh : scheme.surfaceContainer,
      elevation: raised ? 6 : 0,
      shadowColor: Colors.black54,
      borderRadius: BorderRadius.circular(18),
      clipBehavior: Clip.antiAlias,
      child: Padding(
        padding: EdgeInsets.fromLTRB(14, 12, onClose == null ? 14 : 4, 12),
        child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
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
                Text(
                  body,
                  maxLines: 3,
                  overflow: TextOverflow.ellipsis,
                  style: text.bodySmall?.copyWith(color: scheme.onSurfaceVariant, fontFeatures: const [FontFeature.tabularFigures()]),
                ),
              ]),
            ),
            // No tooltip: the banner sits in `MaterialApp.builder`, above the navigator's Overlay, which tooltips need.
            if (onClose != null)
              Semantics(
                container: true,
                button: true,
                label: 'Move to notifications',
                excludeSemantics: true,
                child: IconButton(
                  visualDensity: VisualDensity.compact,
                  icon: Icon(Icons.close_rounded, size: 20, color: scheme.onSurfaceVariant),
                  onPressed: onClose,
                ),
              ),
          ]),
          if (action != null) ...[
            const SizedBox(height: 10),
            Padding(
              padding: EdgeInsets.only(left: 50, right: onClose == null ? 0 : 10),
              child: Row(children: [
                Expanded(
                  child: busy
                      ? ClipRRect(
                          borderRadius: BorderRadius.circular(4),
                          child: LinearProgressIndicator(
                            value: state.progress,
                            minHeight: 6,
                            color: state.phase == AltUpdatePhase.downloading ? scheme.primary : scheme.outline,
                            backgroundColor: scheme.primary.withValues(alpha: 0.12),
                          ),
                        )
                      : const SizedBox.shrink(),
                ),
                const SizedBox(width: 12),
                quiet
                    ? OutlinedButton.icon(onPressed: onAction, icon: Icon(actionIcon, size: 18), label: Text(action), style: style)
                    : FilledButton.icon(onPressed: onAction, icon: Icon(actionIcon, size: 18), label: Text(action), style: style),
              ]),
            ),
          ],
        ]),
      ),
    );
  }
}
