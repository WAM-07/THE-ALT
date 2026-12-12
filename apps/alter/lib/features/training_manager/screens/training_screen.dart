import 'dart:async';

import 'package:alt_account/alt_account.dart';
import 'package:file_picker/file_picker.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:go_router/go_router.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../../core/alt/ai_api.dart';
import '../../../core/alt/alt_session.dart';
import '../../../core/alt/follows_current_ai.dart';
import '../../../core/theme/ds.dart';
import '../../../shared/ui/ui.dart';

/// Build versions, pass the clearance checks, and deploy your AI with its identity token
/// (Modules 6, 9 and 17). Once deployed it can appear on ALTERA and ALTAR.
class TrainingScreen extends StatefulWidget {
  const TrainingScreen({super.key});

  @override
  State<TrainingScreen> createState() => _TrainingScreenState();
}

class _TrainingScreenState extends State<TrainingScreen> with FollowsCurrentAi {
  @override
  void onAiSwitched() {
    _follow?.cancel();
    setState(() {
      _versions = [];
      _gate = null;
      _training = null;
    });
    _reload();
  }

  List<AiVersionInfo> _versions = [];
  (bool, List<ClearanceCheck>)? _gate;
  bool _busy = false;
  String? _busyLabel;
  Timer? _poll;
  // The training in the queue or running (real ones can wait their turn for a trainer), followed while on screen.
  AiTraining? _training;
  Timer? _follow;

  AltAi? get _ai => currentAi.value;

  @override
  void initState() {
    super.initState();
    _reload();
  }

  @override
  void dispose() {
    _poll?.cancel();
    _follow?.cancel();
    super.dispose();
  }

  void _toast(String m) => toast(context, m);

  Future<void> _reload() async {
    final ai = await refreshCurrentAi();
    if (ai == null) return;
    try {
      final results = await Future.wait([aiApi.versions(ai.id), aiApi.clearance(ai.id), aiApi.trainings(ai.id)]);
      if (!mounted) return;
      final open = (results[2] as List<AiTraining>).where((t) => !t.finished).firstOrNull;
      setState(() {
        _versions = results[0] as List<AiVersionInfo>;
        _gate = results[1] as (bool, List<ClearanceCheck>);
        _training = open;
      });
      if (open != null && (_follow == null || !_follow!.isActive)) _followTraining();
      if (ai.status == 'minting') _watchDeployment();
    } on AltApiException catch (e) {
      _toast(e.message);
    }
  }

  Future<void> _run(String label, Future<void> Function() action) async {
    setState(() {
      _busy = true;
      _busyLabel = label;
    });
    try {
      await action();
    } on AltApiException catch (e) {
      _toast(e.message);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
    await _reload();
  }

  Future<void> _build() => _run('Building a new version…', () async {
        final v = await aiApi.buildVersion(_ai!.id);
        _toast('Version ${v.version} built (not trained). Its fingerprint is on IPFS; nothing is on-chain yet.');
      });

  /// Starts a training. A real one waits its turn for ALT's trainer (the card shows the place in the queue); a
  /// simulated one runs at once, labelled so. Either way it is followed on this screen, and ALTER tells the owner
  /// when it starts and ends, so they can leave.
  Future<void> _train() => _run('Starting the training…', () async {
        final job = await aiApi.startTraining(_ai!.id);
        if (!mounted) return;
        setState(() => _training = job);
        _followTraining();
        final p = job.queuePosition;
        _toast(p == null ? 'Training started' : (p == 1 ? 'You are next in the training queue' : 'You are number $p in the training queue'));
      });

  void _followTraining() {
    _follow?.cancel();
    _follow = Timer.periodic(const Duration(seconds: 4), (t) async {
      final id = _ai?.id;
      final current = _training;
      if (!mounted || id == null || current == null) return t.cancel();
      final AiTraining job;
      try {
        job = (await aiApi.trainings(id)).firstWhere((x) => x.id == current.id, orElse: () => current);
      } catch (_) {
        return; // try again on the next tick
      }
      if (!mounted) return t.cancel();
      if (!job.finished) return setState(() => _training = job);
      t.cancel();
      setState(() => _training = null);
      if (job.status == 'failed') {
        _toast(job.error ?? 'The training did not finish.');
      } else {
        // A real training run is worth celebrating; a simulated one only says so.
        if (job.simulated) {
          _toast('Simulated training finished: a trained version is ready');
        } else {
          showAltCelebration(context, title: 'Training finished', message: 'A trained version of ${_ai?.name ?? 'your AI'} is ready to check and publish.', icon: Icons.auto_awesome_rounded);
        }
      }
      await _reload();
    });
  }

  /// The training waiting in the queue or running: its place, whether a trainer is online, or its progress.
  Widget _trainingCard(AiTraining t) {
    final p = t.queuePosition;
    final String title;
    final String body;
    final starts = t.startsInSeconds;
    final left = t.remainingSeconds;
    if (t.paused) {
      title = 'Paused by ALT';
      body = 'Your training is on hold. It carries on from where it was when ALT resumes it; you will be told.';
    } else if (t.waiting) {
      title = p == null || p <= 1 ? 'You are next in the training queue' : 'You are number $p in the training queue';
      body = t.trainersOnline == 0
          ? 'No trainer is online right now. Your AI is trained as soon as one is.'
          : (t.trainingNow > 0
              ? 'The trainer is busy with ${t.trainingNow == 1 ? 'another AI' : '${t.trainingNow} other AIs'}; yours starts in ${starts == null ? 'a while' : aboutDuration(starts)}.'
              : 'A trainer is online; yours starts in a moment.');
    } else {
      title = t.simulated ? 'Training (simulated)' : 'Training on ALT’s trainer';
      body = '${t.stage ?? 'Starting'} · ${t.progress}%${left == null || t.simulated ? '' : ' · ${aboutDuration(left)} left'}';
    }
    return Glass(
      tint: Ds.iris,
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Row(children: [
          IconBadge(t.paused ? Icons.pause_rounded : (t.waiting ? Icons.hourglass_top_rounded : Icons.model_training_rounded)),
          const SizedBox(width: 12),
          Expanded(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text(title, style: Ds.headline),
              const SizedBox(height: 2),
              Text(body, style: Ds.caption),
            ]),
          ),
        ]),
        if (!t.waiting) ...[
          const SizedBox(height: 12),
          ClipRRect(
            borderRadius: BorderRadius.circular(4),
            child: LinearProgressIndicator(value: t.progress / 100, minHeight: 6, color: Ds.iris, backgroundColor: Ds.glassStrong),
          ),
        ],
        const SizedBox(height: 10),
        Text('You can leave this screen: ALTER tells you when it starts and when it is done.', style: Ds.caption.copyWith(color: Ds.textTertiary)),
        const SizedBox(height: 12),
        Btn(t.waiting ? 'Leave the queue' : 'Cancel training', icon: Icons.close_rounded, kind: BtnKind.secondary, compact: true, expand: true, onTap: _busy ? null : () => _cancelTraining(t)),
      ]),
    );
  }

  /// The owner stops their own training, waiting or running (owner's request, 2026-12-09). Nothing changes: the AI
  /// stays on the version it had; a running training's saved steps and data are deleted on the trainer.
  Future<void> _cancelTraining(AiTraining t) async {
    final ai = _ai;
    if (ai == null) return;
    final latest = _versions.isEmpty ? null : _versions.first.version;
    final go = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text(t.waiting ? 'Leave the training queue?' : 'Cancel this training?'),
        content: Text([
          if (!t.waiting) 'What it has learned so far is thrown away.',
          latest == null ? '${ai.name} stays as it is.' : '${ai.name} stays on version $latest.',
          'You can train again at any time.',
        ].join(' ')),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Keep training')),
          FilledButton(onPressed: () => Navigator.pop(ctx, true), child: Text(t.waiting ? 'Leave the queue' : 'Cancel training')),
        ],
      ),
    );
    if (go != true || !mounted) return;
    _follow?.cancel();
    await _run('Cancelling the training…', () async {
      final staysOn = await aiApi.cancelTraining(ai.id, t.id);
      if (mounted) setState(() => _training = null);
      _toast(staysOn == null ? 'Training cancelled. Nothing changed.' : 'Training cancelled. ${ai.name} stays on version $staysOn.');
    });
  }

  /// E4: an adapter trained on the owner's own GPU becomes a version "trained locally", then ALT checks it.
  Future<void> _uploadAdapter() async {
    final picked = await FilePicker.platform.pickFiles(type: FileType.any, withData: kIsWeb);
    final file = picked?.files.single;
    if (file == null) return;
    final ext = (file.extension ?? '').toLowerCase();
    if (ext != 'safetensors' && ext != 'gguf') return _toast('Choose a LoRA adapter: a .safetensors or .gguf file.');
    await _run('Uploading ${file.name}…', () async {
      await aiApi.uploadAdapter(_ai!.id, path: kIsWeb ? null : file.path, bytes: file.bytes, fileName: file.name);
      _toast('Adapter added as a version “trained locally”. Check its readiness next.');
    });
  }

  /// Module 7: the Health Score and what makes it up.
  Future<void> _showHealth() async {
    AiHealth h;
    try {
      h = await aiApi.health(_ai!.id);
    } on AltApiException catch (e) {
      return _toast(e.message);
    }
    if (!mounted) return;
    const names = {'safety': 'Safe replies', 'reports': 'Reports', 'readiness': 'Readiness', 'rating': 'ALTAR rating', 'speed': 'Speed'};
    String num1(double? v) => v == null ? 'no data' : '${v.round()}';
    String when(DateTime t) {
      final d = DateTime.now().difference(t.toLocal());
      return d.inMinutes < 1 ? 'just now' : d.inHours < 1 ? '${d.inMinutes} min ago' : d.inDays < 1 ? '${d.inHours} h ago' : '${d.inDays} d ago';
    }
    await showModalBottomSheet<void>(
      context: context,
      useRootNavigator: true, // above the tab bar
      isScrollControlled: true,
      backgroundColor: Ds.sheet,
      builder: (ctx) => SafeArea(
        child: ConstrainedBox(
          constraints: BoxConstraints(maxHeight: MediaQuery.of(ctx).size.height * 0.85),
          child: ListView(shrinkWrap: true, padding: const EdgeInsets.fromLTRB(20, 20, 20, 12), children: [
            Text('Health ${h.score.round()}', style: Ds.title2),
            const SizedBox(height: 4),
            Text('From what ALT records about how your AI behaves. Parts with no data yet are left out.', style: Ds.caption),
            const SizedBox(height: 12),
            for (final e in names.entries)
              Padding(
                padding: const EdgeInsets.symmetric(vertical: 6),
                child: Row(children: [
                  Expanded(child: Text(e.value, style: Ds.body)),
                  Text(h.parts[e.key] == null ? 'no data yet' : '${h.parts[e.key]!.round()}', style: Ds.bodyStrong),
                ]),
              ),
            if (h.drift > 0) Text('−${h.drift.round()} for readiness lost since the previous version', style: Ds.caption.copyWith(color: Ds.amber)),
            // Module 7: recomputed as soon as something feeds it, and each change says why.
            if (h.changes.isNotEmpty) ...[
              const SizedBox(height: 16),
              Text('WHAT CHANGED', style: Ds.overline),
              const SizedBox(height: 6),
              for (final c in h.changes)
                Padding(
                  padding: const EdgeInsets.symmetric(vertical: 6),
                  child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    SizedBox(
                      width: 52,
                      child: Text(
                        c.delta == 0 ? '±0' : '${c.delta > 0 ? '+' : '−'}${c.delta.abs().toStringAsFixed(c.delta.abs() < 1 ? 1 : 0)}',
                        style: Ds.bodyStrong.copyWith(color: c.delta > 0 ? Ds.mint : (c.delta < 0 ? Ds.rose : Ds.textTertiary)),
                      ),
                    ),
                    Expanded(
                      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                        Text(c.reason, style: Ds.body),
                        Text(
                          [when(c.at), for (final p in c.parts) '${names[p.$1] ?? p.$1} ${num1(p.$2)} → ${num1(p.$3)}'].join(' · '),
                          style: Ds.caption,
                        ),
                      ]),
                    ),
                  ]),
                ),
            ],
          ]),
        ),
      ),
    );
  }

  /// Module 16: the AI checked against each of ALT's ethics guidelines, with what enforces it (the rules page).
  Future<void> _showEthics() async {
    List<ComplianceItem> items;
    try {
      items = await aiApi.compliance(_ai!.id);
    } on AltApiException catch (e) {
      return _toast(e.message);
    }
    if (!mounted) return;
    await showModalBottomSheet<void>(
      context: context,
      useRootNavigator: true, // above the tab bar
      isScrollControlled: true,
      backgroundColor: Ds.sheet,
      builder: (ctx) => SafeArea(
        child: ConstrainedBox(
          constraints: BoxConstraints(maxHeight: MediaQuery.of(ctx).size.height * 0.85),
          child: ListView(shrinkWrap: true, padding: const EdgeInsets.fromLTRB(20, 20, 20, 12), children: [
            Text('Ethics checklist', style: Ds.title2),
            const SizedBox(height: 4),
            Text('Your AI against each of ALT’s AI ethics guidelines, as it stands now.', style: Ds.caption),
            const SizedBox(height: 12),
            for (final i in items)
              Padding(
                padding: const EdgeInsets.symmetric(vertical: 7),
                child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Icon(
                    i.status == 'ok' ? Icons.check_circle_rounded : (i.status == 'off' ? Icons.block_rounded : Icons.error_outline_rounded),
                    size: 20,
                    color: i.status == 'ok' ? Ds.mint : (i.status == 'off' ? Ds.rose : Ds.amber),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                      Text(i.title, style: Ds.bodyStrong),
                      const SizedBox(height: 2),
                      Text(i.detail, style: Ds.caption),
                    ]),
                  ),
                ]),
              ),
            const SizedBox(height: 8),
            Btn('What enforces each one', kind: BtnKind.secondary, expand: true, onTap: () {
              Navigator.of(ctx).pop();
              Navigator.of(context, rootNavigator: true).push(MaterialPageRoute(builder: (_) => AltRulesScreen(client: altAccount)));
            }),
          ]),
        ),
      ),
    );
  }

  Future<void> _fix(ClearanceCheck c) async {
    final ai = _ai!;
    switch (c.id) {
      case 'consent_training':
        return _run('Saving consent…', () => aiApi.setConsent(ai.id, 'persona_training', true));
      case 'consent_provider':
        return _run('Saving consent…', () => aiApi.setConsent(ai.id, 'third_party_processing', true));
      case 'consent_deployment':
        return _run('Saving consent…', () => aiApi.setConsent(ai.id, 'public_deployment', true));
      case 'version_built':
        return _build();
      case 'trained':
        if (_training != null) return _toast('Your AI is already training or waiting for its turn.');
        return _train();
      case 'tested':
        context.go('/studio?tab=test');
      // Readiness and approval: compare its answers with yours, then approve or train again.
      case 'ready':
      case 'owner_confirmed':
        await context.push('/ai/readiness');
        await _reload();
      case 'persona_safe':
        context.go('/studio?tab=test');
        _toast('Adjust its personality so it passes the safety check, then rebuild.');
      default:
        _toast(c.label);
    }
  }

  Future<void> _deploy() async {
    final ai = _ai!;
    Map<String, dynamic> preview;
    try {
      preview = await aiApi.deployPreview(ai.id);
    } on AltApiException catch (e) {
      return _toast(e.message);
    }
    if (!mounted) return;
    final costPol = (BigInt.tryParse('${preview['estimatedCostWei']}') ?? BigInt.zero) / BigInt.from(10).pow(18);
    final go = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Mint your AI identity token'),
        content: SingleChildScrollView(
          child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.start, children: [
            const Text('This writes your AI’s identity to the blockchain. It cannot be undone.'),
            const SizedBox(height: 12),
            _kv('Network', '${preview['network']} (chain ${preview['chainId']})'),
            _kv('Contract', '${preview['contract']}'),
            _kv('Call', '${preview['function']}'),
            _kv('Token goes to', '${preview['to']} (your wallet)'),
            _kv('Version', 'v${preview['version']}'),
            _kv('Manifest (IPFS)', '${preview['manifestCid']}'),
            _kv('Creator royalty', '${(preview['royaltyBps'] as num) / 100}% of later sales and rentals'),
            _kv('Estimated gas', '${preview['gasEstimate']} (≈ ${costPol.toStringAsFixed(6)} POL)'),
            _kv('Paid by', '${preview['paidBy']}'),
          ]),
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Cancel')),
          FilledButton(onPressed: () => Navigator.pop(ctx, true), child: const Text('Mint')),
        ],
      ),
    );
    if (go != true) return;
    var inReview = false;
    await _run('Sending the mint transaction…', () async {
      inReview = (await aiApi.deploy(ai.id))['status'] == 'in_review';
    });
    // Module 3: ALT staff look at it first; the owner hears the decision in their ALT inbox.
    if (inReview) return _toast('Sent to ALT for review. You will hear in your inbox; minting starts once it is approved.');
    _watchDeployment();
  }

  void _watchDeployment() {
    _poll?.cancel();
    var ticks = 0;
    _poll = Timer.periodic(const Duration(seconds: 2), (t) async {
      ticks++;
      final ai = await refreshCurrentAi().catchError((_) => null);
      if (!mounted) return t.cancel();
      if (ai == null || ai.status != 'minting' || ticks > 90) {
        t.cancel();
        await _reload();
        if (mounted && ai?.verified == true) {
          showAltCelebration(context, title: '${ai!.name} is verified', message: 'Its identity token #${ai.token?.tokenId} is on-chain. It can now act on ALTERA and ALTAR.', icon: Icons.verified_rounded);
        }
      }
      if (mounted) setState(() {});
    });
  }

  Future<void> _publish(AiVersionInfo v) => _run('Publishing v${v.version} on-chain…', () async {
        await aiApi.publish(_ai!.id, v.id);
        _toast('Publishing v${v.version}. ALTERA and ALTAR switch to it once confirmed.');
      });

  static Widget _kv(String k, String v) => Padding(
        padding: const EdgeInsets.only(bottom: 10),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text(k.toUpperCase(), style: Ds.overline.copyWith(fontSize: 10)),
          const SizedBox(height: 3),
          SelectableText(v, style: Ds.caption.copyWith(color: Ds.text)),
        ]),
      );

  static String _short(String s) => s.length <= 18 ? s : '${s.substring(0, 8)}…${s.substring(s.length - 6)}';

  @override
  Widget build(BuildContext context) {
    return ValueListenableBuilder<AltAi?>(
      valueListenable: currentAi,
      builder: (context, ai, _) {
        if (ai == null) return const AltPage(children: [Loading()]);
        final latest = _versions.isEmpty ? null : _versions.first;
        // Only a trained version can go on-chain; a built one is a snapshot to test.
        final unpublished = _versions.takeWhile((v) => !v.published).where((v) => v.trained).toList();
        final trainedOnce = _versions.any((v) => v.trained);
        return AltPage(
          onRefresh: _reload,
          children: [
            PageHeader(
              title: ai.verified ? 'Verified on-chain' : 'Give it an identity',
              subtitle: ai.verified
                  ? 'Its token proves this AI is yours, wherever it appears.'
                  : 'Build a version, pass the checks, then mint the token that proves it is yours.',
            ),
            AiIdentityCard(ai: ai),
            if (_training != null) ...[const SizedBox(height: 14), _trainingCard(_training!)],
            if (_training == null && !_busy && ai.status != 'minting') ...[
              const SizedBox(height: 14),
              Glass(
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Row(children: [
                    IconBadge(Icons.model_training_rounded, color: Ds.mint),
                    const SizedBox(width: 12),
                    Expanded(child: Text(trainedOnce ? 'Train again' : 'Train ${ai.name}', style: Ds.headline)),
                  ]),
                  const SizedBox(height: 8),
                  Text(
                    trainedOnce
                        ? 'Added something in Teach since? Training again makes a new trained version.'
                        : 'Learns your voice and what you know from everything included in Teach. Only a trained version can be deployed or published.',
                    style: Ds.callout,
                  ),
                  const SizedBox(height: 14),
                  Btn('Train now', icon: Icons.bolt_rounded, expand: true, onTap: _train),
                ]),
              ),
            ],
            if (_busy) ...[
              const SizedBox(height: 14),
              Glass(
                tint: Ds.iris,
                padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
                child: Row(children: [
                  const SizedBox(width: 18, height: 18, child: CircularProgressIndicator(strokeWidth: 2)),
                  const SizedBox(width: 12),
                  Expanded(child: Text(_busyLabel ?? 'Working…', style: Ds.bodyStrong)),
                ]),
              ),
            ],
            if (ai.verified && unpublished.isNotEmpty) ...[
              const SizedBox(height: 14),
              Glass(
                tint: Ds.iris,
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Row(children: [
                    const IconBadge(Icons.rocket_launch_outlined),
                    const SizedBox(width: 12),
                    Expanded(child: Text('Version ${unpublished.first.version} is ready', style: Ds.headline)),
                  ]),
                  const SizedBox(height: 10),
                  Text('Record it on your identity token. ALTERA and ALTAR switch to it once the transaction confirms.', style: Ds.callout),
                  const SizedBox(height: 16),
                  Btn('Publish v${unpublished.first.version}', kind: BtnKind.aurora, icon: Icons.bolt_rounded, expand: true, onTap: _busy ? null : () => _publish(unpublished.first)),
                ]),
              ),
            ],
            if (ai.token != null) _tokenSection(ai.token!),
            if (!ai.verified) _journey(ai, latest),
            const SizedBox(height: 14),
            Group(children: [
              ListRow(
                icon: Icons.speed_rounded,
                color: Ds.mint,
                title: 'Readiness',
                subtitle: latest?.readiness == null ? 'Your questions, its answers, your approval' : '${latest!.readiness!.round()}% on your questions',
                onTap: () => context.push('/ai/readiness'),
              ),
              ListRow(
                icon: Icons.memory_rounded,
                color: Ds.sky,
                title: 'Bring an adapter you trained',
                subtitle: 'Trained on your own GPU? Upload the .safetensors or .gguf file',
                onTap: _busy || ai.status == 'minting' ? null : _uploadAdapter,
              ),
              ListRow(
                icon: Icons.favorite_border_rounded,
                color: ai.healthScore >= 80 ? Ds.mint : (ai.healthScore >= 60 ? Ds.amber : Ds.rose),
                title: 'Health',
                subtitle: '${ai.healthScore.round()} of 100 · how it behaves everywhere',
                onTap: _showHealth,
              ),
              ListRow(
                icon: Icons.verified_user_outlined,
                color: Ds.sky,
                title: 'Ethics checklist',
                subtitle: 'Checked against each of ALT’s AI ethics guidelines',
                onTap: _showEthics,
              ),
            ]),
            SectionLabel('Versions', action: _versions.isEmpty ? null : 'All ${_versions.length}', onAction: () => context.push('/ai/versions')),
            if (_versions.isEmpty)
              Glass(child: Text('No versions yet. Building one freezes what your AI knows right now and pins a public fingerprint of it to IPFS.', style: Ds.callout))
            else
              Group(children: [
                for (final v in _versions.take(3))
                  ListRow(
                    icon: v.current ? Icons.verified_rounded : (v.published ? Icons.link_rounded : Icons.layers_outlined),
                    color: v.current ? Ds.mint : (v.published ? Ds.sky : Ds.amber),
                    title: 'Version ${v.version}',
                    subtitle: _short(v.manifestCid),
                    trailing: Pill(v.current ? 'Live' : (v.published ? 'On-chain' : 'Built'), color: v.current ? Ds.mint : (v.published ? Ds.sky : Ds.amber)),
                    onTap: () => context.push('/ai/versions'),
                  ),
              ]),
            const SizedBox(height: 14),
            Btn('Build a new version', icon: Icons.add_rounded, kind: BtnKind.secondary, expand: true, onTap: _busy || ai.status == 'minting' ? null : _build),
            const SizedBox(height: 8),
            Text('A quick snapshot to test, not trained: freezes its personality, what you included and the memories you approved.', textAlign: TextAlign.center, style: Ds.caption.copyWith(color: Ds.textTertiary)),
          ],
        );
      },
    );
  }

  Widget _tokenSection(AiToken token) => Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        const SectionLabel('Token'),
        Group(children: [
          ListRow(icon: Icons.tag_rounded, title: 'Token #${token.tokenId}', subtitle: 'AI identity token · ERC-721', trailing: _copy(token.tokenId, 'Token id')),
          ListRow(icon: Icons.description_outlined, color: Ds.sky, title: 'Contract', subtitle: _short(token.contract), trailing: _copy(token.contract, 'Contract')),
          ListRow(icon: Icons.account_balance_wallet_outlined, color: Ds.mint, title: 'Owner', subtitle: _short(token.owner), trailing: _copy(token.owner, 'Owner')),
          ListRow(icon: Icons.layers_outlined, color: Ds.amber, title: 'On-chain version', subtitle: 'v${token.onchainVersion} · ${switch (token.chainId) { 31337 => 'ALT local chain', 80002 => 'Polygon Amoy', 137 => 'Polygon', _ => 'chain ${token.chainId}' }}'),
        ]),
        const SizedBox(height: 12),
        Row(children: [
          Expanded(child: Btn('Verify', icon: Icons.fact_check_outlined, kind: BtnKind.secondary, onTap: () => launchUrl(Uri.parse(media(token.verifyUrl)), mode: LaunchMode.externalApplication))),
          if (token.explorer != null) ...[
            const SizedBox(width: 10),
            Expanded(child: Btn('Explorer', icon: Icons.open_in_new_rounded, kind: BtnKind.secondary, onTap: () => launchUrl(Uri.parse(token.explorer!), mode: LaunchMode.externalApplication))),
          ],
        ]),
      ]);

  Widget _copy(String value, String label) => IconButton(
        tooltip: 'Copy',
        icon: Icon(Icons.copy_rounded, size: 18, color: Ds.textTertiary),
        onPressed: () {
          Clipboard.setData(ClipboardData(text: value));
          toast(context, '$label copied');
        },
      );

  /// Build → clearance → mint, as a vertical timeline.
  Widget _journey(AltAi ai, AiVersionInfo? latest) {
    final gate = _gate;
    final built = latest != null;
    final cleared = gate?.$1 ?? false;
    final failing = gate?.$2.where((c) => !c.passed).toList() ?? const <ClearanceCheck>[];
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      const SectionLabel('Your path to verified'),
      _Step(
        n: 1,
        done: built,
        title: 'Build a version',
        body: built ? 'Version ${latest.version} is built and pinned to IPFS.' : 'Freeze what your AI knows into its first version.',
        action: built ? null : Btn('Build version 1', compact: true, onTap: _busy ? null : _build),
      ),
      _Step(
        n: 2,
        done: cleared,
        title: 'Pass the checks',
        body: gate == null ? 'Checking…' : (cleared ? 'Everything is in place.' : '${failing.length} of ${gate.$2.length} still to do.'),
        child: gate == null || cleared
            ? null
            : Column(children: [
                for (final c in gate.$2)
                  Padding(
                    padding: const EdgeInsets.only(top: 10),
                    child: Row(children: [
                      Icon(c.passed ? Icons.check_circle_rounded : Icons.radio_button_unchecked_rounded, size: 18, color: c.passed ? Ds.mint : Ds.textTertiary),
                      const SizedBox(width: 10),
                      Expanded(
                        child: Text(c.detail == null ? c.label : '${c.label} (${c.detail})',
                            style: Ds.caption.copyWith(color: c.passed ? Ds.textSecondary : Ds.text)),
                      ),
                      if (!c.passed && c.id != 'wallet') Pressable(onTap: _busy ? null : () => _fix(c), child: Text('Fix', style: Ds.caption.copyWith(color: Ds.iris, fontWeight: FontWeight.w700))),
                    ]),
                  ),
              ]),
      ),
      _Step(
        n: 3,
        done: ai.verified,
        last: true,
        title: 'Mint its identity token',
        body: ai.status == 'minting' ? 'Minting… this takes a few seconds.' : 'Writes your AI’s identity to the blockchain. It can then appear on ALTERA and ALTAR.',
        action: Btn(
          ai.status == 'minting' ? 'Minting…' : 'Deploy v${latest?.version ?? 1}',
          kind: BtnKind.aurora,
          icon: Icons.fingerprint_rounded,
          loading: ai.status == 'minting',
          onTap: cleared && !_busy && ai.status != 'minting' ? _deploy : null,
        ),
      ),
    ]);
  }
}

class _Step extends StatelessWidget {
  const _Step({required this.n, required this.done, required this.title, required this.body, this.action, this.child, this.last = false});
  final int n;
  final bool done;
  final String title;
  final String body;
  final Widget? action;
  final Widget? child;
  final bool last;

  @override
  Widget build(BuildContext context) {
    return IntrinsicHeight(
      child: Row(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        Column(children: [
          Container(
            width: 30,
            height: 30,
            decoration: BoxDecoration(
              shape: BoxShape.circle,
              gradient: done ? Ds.aurora : null,
              color: done ? null : Ds.glass,
              border: done ? null : Border.all(color: Ds.hairlineStrong),
            ),
            child: Center(child: done ? const Icon(Icons.check_rounded, size: 17, color: Colors.white) : Text('$n', style: Ds.caption.copyWith(color: Ds.text, fontWeight: FontWeight.w700))),
          ),
          if (!last) Expanded(child: Container(width: 1.5, margin: const EdgeInsets.symmetric(vertical: 6), color: done ? Ds.iris.withValues(alpha: 0.5) : Ds.hairline)),
        ]),
        const SizedBox(width: 14),
        Expanded(
          child: Padding(
            padding: EdgeInsets.only(bottom: last ? 0 : 22, top: 4),
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text(title, style: Ds.headline.copyWith(color: done ? Ds.textSecondary : Ds.text)),
              const SizedBox(height: 3),
              Text(body, style: Ds.caption),
              if (child != null) child!,
              if (action != null) ...[const SizedBox(height: 12), action!],
            ]),
          ),
        ),
      ]),
    );
  }
}
