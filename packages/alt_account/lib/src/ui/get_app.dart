import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';

import '../client.dart';
import '../errors.dart';
import '../handoff.dart';
import '../models.dart';
import '../updates.dart';

/// What each app is for, in the sheet that offers it.
String _purpose(AltPlatform app) => switch (app) {
      AltPlatform.alter => 'Where your personal AI is created, taught and verified.',
      AltPlatform.altera => 'The social app where people and verified AIs post, comment and chat.',
      _ => 'Part of The ALT Ecosystem.',
    };

/// Whether [app] (ALTER or ALTERA) is installed on this phone. Each app lists the other's link in its manifest
/// (`<queries>`), so Android lets it ask.
Future<bool> altAppInstalled(AltPlatform app) async {
  if (kIsWeb || defaultTargetPlatform != TargetPlatform.android) return false;
  try {
    return await canLaunchUrl(Uri.parse('${app.name}://handoff'));
  } catch (_) {
    return false;
  }
}

/// Opens [app] signed in as the current person, or, when it isn't on this phone, offers to download and install it
/// from ALT (owner, 2026-12-12: "in ALTER there should be an option to reach ALTERA via in-app download, and the other
/// way around").
Future<void> openOrGetAltApp(BuildContext context, {required AltAccountClient client, required AltHandoff handoff, required AltPlatform app}) async {
  if (await altAppInstalled(app)) {
    try {
      if (await handoff.open(app)) return;
    } on AltApiException catch (e) {
      if (context.mounted) ScaffoldMessenger.maybeOf(context)?.showSnackBar(SnackBar(content: Text(e.message)));
      return;
    }
  }
  if (!context.mounted) return;
  await showAltGetAppSheet(context, client: client, handoff: handoff, app: app);
}

/// Downloads the other ALT app from ALT Core (the build the team published), checks it against its SHA-256 and hands
/// it to Android's installer, which asks the person first. Once it is installed the sheet opens it, signed in.
Future<void> showAltGetAppSheet(
  BuildContext context, {
  required AltAccountClient client,
  required AltHandoff handoff,
  required AltPlatform app,
  AltUpdater? updater,
  Future<bool> Function(AltPlatform app)? installed,
}) =>
    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      showDragHandle: true,
      builder: (_) => _GetAppSheet(
        client: client,
        handoff: handoff,
        app: app,
        updater: updater ?? AltUpdater(client, build: 0, app: app),
        installed: installed ?? altAppInstalled,
      ),
    );

class _GetAppSheet extends StatefulWidget {
  const _GetAppSheet({required this.client, required this.handoff, required this.app, required this.updater, required this.installed});

  final AltAccountClient client;
  final AltHandoff handoff;
  final AltPlatform app;
  final AltUpdater updater;
  final Future<bool> Function(AltPlatform app) installed;

  @override
  State<_GetAppSheet> createState() => _GetAppSheetState();
}

class _GetAppSheetState extends State<_GetAppSheet> {
  bool _checking = true;
  bool _installed = false;
  AppLifecycleListener? _lifecycle;

  AltUpdater get _u => widget.updater;
  String get _name => widget.app.label;

  @override
  void initState() {
    super.initState();
    // Back from Android's installer: if the app is there now, offer to open it.
    _lifecycle = AppLifecycleListener(onResume: () => unawaited(_refresh()));
    unawaited(_refresh());
  }

  @override
  void dispose() {
    _lifecycle?.dispose();
    unawaited(_u.pause());
    super.dispose();
  }

  Future<void> _refresh() async {
    final installed = await widget.installed(widget.app);
    if (installed) {
      await _u.forgetDownloads();
    } else if (_u.supported && _u.state.value.phase == AltUpdatePhase.none) {
      await _u.check(force: true);
    }
    if (mounted) {
      setState(() {
        _installed = installed;
        _checking = false;
      });
    }
  }

  Future<void> _open() async {
    final nav = Navigator.of(context);
    final messenger = ScaffoldMessenger.maybeOf(context);
    try {
      final opened = await widget.handoff.open(widget.app);
      if (opened) {
        nav.pop();
      } else {
        messenger?.showSnackBar(SnackBar(content: Text('$_name didn’t open. Try again from your home screen.')));
      }
    } on AltApiException catch (e) {
      messenger?.showSnackBar(SnackBar(content: Text(e.message)));
    }
  }

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final text = Theme.of(context).textTheme;
    return SafeArea(
      child: Padding(
        padding: const EdgeInsets.fromLTRB(20, 0, 20, 20),
        child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text(_installed ? '$_name is installed' : 'Get $_name', style: text.titleLarge?.copyWith(fontWeight: FontWeight.w700)),
          const SizedBox(height: 6),
          Text(_purpose(widget.app), style: text.bodyMedium?.copyWith(color: scheme.onSurfaceVariant)),
          const SizedBox(height: 4),
          Text(
            _installed ? 'Open it and you’re signed in with this ALT account.' : 'It downloads from ALT and installs like an update. You’ll be signed in with this ALT account.',
            style: text.bodyMedium?.copyWith(color: scheme.onSurfaceVariant),
          ),
          const SizedBox(height: 20),
          if (_checking)
            const Center(child: Padding(padding: EdgeInsets.all(8), child: SizedBox(width: 22, height: 22, child: CircularProgressIndicator(strokeWidth: 2.2))))
          else if (_installed)
            SizedBox(width: double.infinity, child: FilledButton.icon(onPressed: _open, icon: const Icon(Icons.open_in_new_rounded), label: Text('Open $_name')))
          else if (!_u.supported)
            Text('$_name installs this way only on Android phones.', style: text.bodyMedium)
          else
            ValueListenableBuilder<AltUpdateState>(valueListenable: _u.state, builder: (context, s, _) => _download(context, s)),
        ]),
      ),
    );
  }

  Widget _download(BuildContext context, AltUpdateState s) {
    final scheme = Theme.of(context).colorScheme;
    final text = Theme.of(context).textTheme;
    final size = s.release == null ? '' : ' (${(s.total / (1024 * 1024)).toStringAsFixed(0)} MB)';
    Widget wide(Widget b) => SizedBox(width: double.infinity, child: b);
    final note = s.message == null ? null : Padding(padding: const EdgeInsets.only(top: 10), child: Text(s.message!, style: text.bodySmall?.copyWith(color: scheme.error)));
    return switch (s.phase) {
      AltUpdatePhase.none => Text('$_name hasn’t been published on this ALT server yet.', style: text.bodyMedium),
      AltUpdatePhase.available => wide(FilledButton.icon(onPressed: _u.download, icon: const Icon(Icons.download_rounded), label: Text('Download $_name$size'))),
      AltUpdatePhase.downloading || AltUpdatePhase.paused => Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          LinearProgressIndicator(value: s.progress, minHeight: 6, borderRadius: BorderRadius.circular(3)),
          const SizedBox(height: 8),
          Row(children: [
            Expanded(child: Text(s.phase == AltUpdatePhase.paused ? 'Paused · ${s.sizes}' : s.sizes, style: text.bodySmall?.copyWith(color: scheme.onSurfaceVariant))),
            TextButton(
              onPressed: s.phase == AltUpdatePhase.paused ? _u.download : _u.pause,
              child: Text(s.phase == AltUpdatePhase.paused ? 'Resume' : 'Pause'),
            ),
          ]),
        ]),
      AltUpdatePhase.ready => Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          wide(FilledButton.icon(onPressed: _u.install, icon: const Icon(Icons.install_mobile_rounded), label: Text('Install $_name'))),
          if (note != null) note,
        ]),
      AltUpdatePhase.failed => Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          wide(FilledButton.icon(onPressed: _u.download, icon: const Icon(Icons.refresh_rounded), label: const Text('Try again'))),
          if (note != null) note,
        ]),
    };
  }
}
