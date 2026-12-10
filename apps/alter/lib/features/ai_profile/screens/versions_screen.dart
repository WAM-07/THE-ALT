import 'package:alt_account/alt_account.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:go_router/go_router.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../../core/alt/ai_api.dart';
import '../../../core/alt/alt_session.dart';
import '../../../core/theme/colors.dart';
import '../../../core/theme/ds.dart';
import '../../../core/theme/gradients.dart';
import '../../../core/theme/typography.dart';
import '../../../shared/ui/ui.dart';
import '../../../shared/widgets/gradient_background.dart';
import '../../persona_interface/screens/chat_screen.dart' show testVersionRequest;

/// Every version of your AI: when it was built, what went into it, its public manifest on IPFS
/// and whether it is recorded on-chain (Modules 6 and 9).
class VersionsScreen extends StatefulWidget {
  const VersionsScreen({super.key});

  @override
  State<VersionsScreen> createState() => _VersionsScreenState();
}

class _VersionsScreenState extends State<VersionsScreen> {
  List<AiVersionInfo>? _versions;
  String? _error;
  bool _busy = false;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    final ai = currentAi.value;
    if (ai == null) return;
    try {
      final v = await aiApi.versions(ai.id);
      if (!mounted) return;
      setState(() {
        _versions = v;
        _error = null;
      });
    } on AltApiException catch (e) {
      if (mounted) setState(() => _error = e.message);
    } catch (_) {
      if (mounted) setState(() => _error = 'Could not reach ALT. Pull down to try again.');
    }
  }

  Future<void> _publish(AltAi ai, AiVersionInfo v) async {
    setState(() => _busy = true);
    try {
      await aiApi.publish(ai.id, v.id);
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('Publishing v${v.version}. You’ll get a notification when it is live.')));
      }
      await Future<void>.delayed(const Duration(seconds: 3));
      await _load();
      await refreshCurrentAi();
    } on AltApiException catch (e) {
      if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.message)));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  /// An earlier trained version used again (owner's request, 2026-12-09). The chain records each manifest once, so it
  /// comes back as the next version: published straight away for a verified AI, otherwise the latest to deploy.
  Future<void> _restore(AltAi ai, AiVersionInfo v) async {
    final go = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text(ai.verified ? 'Publish version ${v.version} again?' : 'Use version ${v.version} again?'),
        content: Text(ai.verified
            ? 'It comes back as a new version with the same personality, data and training, and goes on-chain: ALTERA and ALTAR switch to it. Your draft in Teach does not change.'
            : 'It comes back as your latest version, with the same personality, data and training, ready to check and deploy. Your draft in Teach does not change.'),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Not now')),
          FilledButton(onPressed: () => Navigator.pop(ctx, true), child: Text(ai.verified ? 'Publish again' : 'Use it again')),
        ],
      ),
    );
    if (go != true || !mounted) return;
    setState(() => _busy = true);
    try {
      final r = await aiApi.restoreVersion(ai.id, v.id);
      if (mounted) {
        toast(context, r['publishing'] == true
            ? 'Version ${r['version']} brings back v${v.version}. Publishing it; you’ll be told when it is live.'
            : 'Version ${r['version']} brings back v${v.version}. It is now your latest version.');
      }
      if (r['publishing'] == true) await Future<void>.delayed(const Duration(seconds: 3));
      await _load();
      await refreshCurrentAi();
    } on AltApiException catch (e) {
      if (mounted) toast(context, e.message);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  /// Opens Studio › Test on this version.
  void _test(AltAi ai, AiVersionInfo v) {
    testVersionRequest.value = (aiId: ai.id, version: v);
    context.go('/studio?tab=test');
  }

  static String _date(DateTime? d) {
    if (d == null) return '';
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    final l = d.toLocal();
    return '${l.day} ${months[l.month - 1]} ${l.year}, ${l.hour.toString().padLeft(2, '0')}:${l.minute.toString().padLeft(2, '0')}';
  }

  static String _short(String s) => s.length <= 20 ? s : '${s.substring(0, 10)}…${s.substring(s.length - 8)}';

  /// Module 6: what changed in this version since the previous one.
  Future<void> _showDiff(AiVersionInfo v) async {
    final ai = currentAi.value;
    if (ai == null) return;
    Map<String, dynamic> d;
    try {
      d = await aiApi.versionDiff(ai.id, v.id);
    } on AltApiException catch (e) {
      if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.message)));
      return;
    }
    if (!mounted) return;
    final from = Map<String, dynamic>.from(d['from'] as Map);
    final to = Map<String, dynamic>.from(d['to'] as Map);
    final persona = ((d['persona'] as List?) ?? []).map((e) => Map<String, dynamic>.from(e as Map)).toList();
    final data = Map<String, dynamic>.from(d['data'] as Map);
    final added = ((data['added'] as List?) ?? []).map((e) => Map<String, dynamic>.from(e as Map)).toList();
    final removed = ((data['removed'] as List?) ?? []).map((e) => Map<String, dynamic>.from(e as Map)).toList();
    final mem = Map<String, dynamic>.from(d['memories'] as Map);
    final memAdded = ((mem['added'] as List?) ?? []).cast<String>();
    final memRemoved = ((mem['removed'] as List?) ?? []).cast<String>();
    const fields = {'about': 'About', 'traits': 'Traits', 'interests': 'Interests', 'boundaries': 'Boundaries', 'instructions': 'Private instructions', 'style': 'Style', 'greeting': 'Greeting'};
    const kinds = {'text': 'note', 'document': 'document', 'image': 'picture', 'voice': 'voice note', 'chat_export': 'chat'};
    String item(Map<String, dynamic> f) {
      final name = (f['title'] as String?) ?? 'An item no longer in Teach';
      final file = f['fileName'] as String?;
      final what = [kinds[f['kind']] ?? f['kind'], (f['category'] as String?)?.replaceAll('_', ' ')].whereType<String>().join(', ');
      return '$name${file != null && file != name ? ' ($file)' : ''} · $what${f['deletedSince'] == true ? ' · deleted since' : ''}';
    }

    String line(Map<String, dynamic> p) {
      final field = fields[p['field']] ?? '${p['field']}';
      final add = (p['added'] as List?)?.join(', ');
      final rem = (p['removed'] as List?)?.join(', ');
      if (add != null || rem != null) return '$field: ${[if (add?.isNotEmpty == true) '+ $add', if (rem?.isNotEmpty == true) '− $rem'].join('  ')}';
      if (p['field'] == 'style') return '$field: tone, length or creativity changed';
      if (p['field'] == 'instructions') return p['to'] == null ? '$field removed' : (p['from'] == null ? '$field added' : '$field changed');
      return '$field: ${p['from'] ?? '—'} → ${p['to'] ?? '—'}';
    }

    String engine(Map<String, dynamic> v) => v['engine'] == 'adapter'
        ? switch (v['training']) { 'simulated' => 'simulated training', 'local' => 'trained on your GPU', _ => 'trained on ALT’s trainer' }
        : 'not trained (persona on the base model)';
    Widget head(String t) => Padding(padding: const EdgeInsets.only(top: 14, bottom: 4), child: Text(t, style: Ds.overline.copyWith(fontSize: 10)));
    Widget row(String sign, String text, Color color) => Padding(
          padding: const EdgeInsets.only(top: 3),
          child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
            SizedBox(width: 16, child: Text(sign, style: Ds.callout.copyWith(color: color, fontWeight: FontWeight.w700))),
            Expanded(child: Text(text, style: Ds.callout)),
          ]),
        );

    await showModalBottomSheet<void>(
      context: context,
      backgroundColor: Ds.sheet,
      isScrollControlled: true,
      builder: (ctx) => SafeArea(
        child: ConstrainedBox(
          constraints: BoxConstraints(maxHeight: MediaQuery.of(ctx).size.height * 0.8),
          child: SingleChildScrollView(
            padding: const EdgeInsets.fromLTRB(20, 20, 20, 12),
            child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text('What changed: v${from['version']} → v${v.version}', style: Ds.title2),
              if (to['restoredFrom'] != null) ...[
                const SizedBox(height: 6),
                Text('This version brings back version ${to['restoredFrom']}: the same personality, data and training.', style: Ds.callout),
              ],
              head('FILES AND KNOWLEDGE'),
              if (added.isEmpty && removed.isEmpty) Text('Nothing added or removed', style: Ds.callout),
              for (final f in added) row('+', item(f), Ds.mint),
              for (final f in removed) row('−', item(f), Ds.rose),
              if ((data['unchanged'] as num? ?? 0) > 0) Padding(padding: const EdgeInsets.only(top: 4), child: Text('${data['unchanged']} unchanged', style: Ds.caption)),
              head('MEMORIES'),
              if (memAdded.isEmpty && memRemoved.isEmpty)
                Text(mem['from'] == mem['to'] ? 'No change (${mem['to']})' : '${mem['from']} → ${mem['to']}', style: Ds.callout),
              for (final m in memAdded) row('+', m, Ds.mint),
              for (final m in memRemoved) row('−', m, Ds.rose),
              head('PERSONALITY'),
              if (persona.isEmpty) Text('No change', style: Ds.callout) else for (final p in persona) Text(line(p), style: Ds.callout),
              head('TRAINING'),
              Text(
                d['engineChanged'] == true
                    ? (from['engine'] == to['engine'] && d['adapterChanged'] == true ? 'Trained again: a new adapter (${engine(to)})' : '${engine(from)} → ${engine(to)}')
                    : 'Same as before (${engine(to)})',
                style: Ds.callout,
              ),
            ]),
          ),
        ),
      ),
    );
  }

  /// What can be done with a trained version that is not live: (label, true = publish it as it is / false = bring it
  /// back as a new version). Null when there is nothing to do.
  static (String, bool)? _action(AltAi? ai, AiVersionInfo v, List<AiVersionInfo> all) {
    if (ai == null || !v.trained || v.current) return null;
    if (ai.verified) return v.published ? ('Publish v${v.version} again', false) : ('Publish v${v.version}', true);
    if (v.id == all.first.id) return null; // already the latest: deploy it from Studio › Train
    return ('Use v${v.version} again', false);
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final ai = currentAi.value;
    final versions = _versions;
    return GradientBackground(
      baseColor: isDark ? ALTColors.darkBgPage : ALTColors.lightBgPage,
      layers: isDark ? ALTGradients.alterDark : ALTGradients.alterLight,
      animate: false,
      child: Scaffold(
        backgroundColor: Colors.transparent,
        appBar: topBar(context, title: 'Version history'),
        body: RefreshIndicator(
          onRefresh: _load,
          child: ListView(
            padding: const EdgeInsets.fromLTRB(16, 4, 16, 32),
            children: [
              Text(
                'Each version freezes your AI’s personality, the data you included and the memories you approved. '
                'Its manifest holds only fingerprints (hashes) of your data, never the data itself.',
                style: ALTTypography.bodySmall,
              ),
              const SizedBox(height: 12),
              if (versions == null && _error == null) Padding(padding: EdgeInsets.all(48), child: Center(child: CircularProgressIndicator(color: ALTColors.irisViolet))),
              if (_error != null) Padding(padding: const EdgeInsets.all(24), child: Column(children: [Text(_error!, textAlign: TextAlign.center), TextButton(onPressed: _load, child: const Text('Try again'))])),
              if (versions != null && versions.isEmpty)
                Padding(
                  padding: const EdgeInsets.all(32),
                  child: Column(children: [
                    Icon(Icons.history, size: 48, color: ALTColors.irisViolet),
                    const SizedBox(height: 12),
                    Text('No versions yet', style: ALTTypography.headlineSmall),
                    const SizedBox(height: 6),
                    const Text('Build your first version in Deploy once you have added data and chatted with your AI.', textAlign: TextAlign.center, style: ALTTypography.bodySmall),
                    const SizedBox(height: 12),
                    FilledButton(onPressed: () => context.go('/studio?tab=train'), child: const Text('Go to Deploy')),
                  ]),
                ),
              for (final v in versions ?? <AiVersionInfo>[])
                Card(
                  margin: const EdgeInsets.only(bottom: 12),
                  child: Padding(
                    padding: const EdgeInsets.all(16),
                    child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                      Row(children: [
                        Text('v${v.version}', style: ALTTypography.headlineSmall),
                        // Published on-chain (owner's request: the published icon next to the version).
                        if (v.published) ...[
                          const SizedBox(width: 6),
                          Tooltip(
                            message: v.current ? 'Live on ALTERA and ALTAR' : 'Was published on-chain',
                            child: Icon(v.current ? Icons.verified_rounded : Icons.cloud_done_outlined, size: 20, color: v.current ? ALTColors.jadeSurge : ALTColors.skyFlux),
                          ),
                        ],
                        const SizedBox(width: 8),
                        _Badge(
                          v.current ? 'Live' : (v.published ? 'Published before' : (v.trained ? 'Trained' : 'Built')),
                          v.current ? ALTColors.jadeSurge : (v.published ? ALTColors.skyFlux : ALTColors.solarEmber),
                        ),
                        const Spacer(),
                        Text(_date(v.createdAt), style: ALTTypography.bodySmall),
                      ]),
                      const SizedBox(height: 6),
                      if (v.restoredFrom != null) Text('Brings back version ${v.restoredFrom}', style: ALTTypography.bodySmall.copyWith(fontWeight: FontWeight.w600)),
                      Text('${v.datasets} data item${v.datasets == 1 ? '' : 's'} · ${v.memories} memor${v.memories == 1 ? 'y' : 'ies'} · ${v.trained ? (v.simulated ? 'simulated training' : (v.training == 'local' ? 'trained locally' : 'trained')) : 'not trained'}', style: ALTTypography.bodySmall),
                      const SizedBox(height: 6),
                      _CopyRow(label: 'Manifest', value: v.manifestCid, shown: _short(v.manifestCid)),
                      if (v.onchainTx != null && !v.onchainTx!.startsWith('adopted')) _CopyRow(label: 'Transaction', value: v.onchainTx!, shown: _short(v.onchainTx!)),
                      const SizedBox(height: 4),
                      Wrap(spacing: 4, runSpacing: 0, crossAxisAlignment: WrapCrossAlignment.center, children: [
                        if (ai != null) TextButton.icon(onPressed: () => _test(ai, v), icon: const Icon(Icons.chat_bubble_outline_rounded, size: 18), label: const Text('Test')),
                        if (v.id != versions?.last.id)
                          TextButton.icon(onPressed: () => _showDiff(v), icon: const Icon(Icons.compare_arrows_rounded, size: 18), label: const Text('What changed')),
                        TextButton.icon(
                          onPressed: () => launchUrl(Uri.parse(v.manifestUrl), mode: LaunchMode.externalApplication),
                          icon: const Icon(Icons.open_in_new, size: 18),
                          label: const Text('Raw manifest'),
                        ),
                      ]),
                      if (_action(ai, v, versions!) case final action?) ...[
                        const SizedBox(height: 4),
                        SizedBox(
                          width: double.infinity,
                          child: action.$2
                              ? FilledButton(onPressed: _busy ? null : () => _publish(ai!, v), child: Text(action.$1))
                              : OutlinedButton(onPressed: _busy ? null : () => _restore(ai!, v), child: Text(action.$1)),
                        ),
                      ],
                      if (!v.published && !v.trained)
                        Text('Not trained: a snapshot to test. Only a trained version can go on-chain (Studio › Train).', style: ALTTypography.bodySmall)
                      else if (!v.published && ai != null && !ai.verified && v.id == versions.first.id)
                        Text('Deploy your AI to record this version with its identity token.', style: ALTTypography.bodySmall),
                    ]),
                  ),
                ),
            ],
          ),
        ),
      ),
    );
  }
}

class _Badge extends StatelessWidget {
  const _Badge(this.text, this.color);
  final String text;
  final Color color;

  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
        decoration: BoxDecoration(color: color.withValues(alpha: 0.15), borderRadius: BorderRadius.circular(12)),
        child: Text(text, style: ALTTypography.labelMedium.copyWith(color: color)),
      );
}

class _CopyRow extends StatelessWidget {
  const _CopyRow({required this.label, required this.value, required this.shown});
  final String label;
  final String value;
  final String shown;

  @override
  Widget build(BuildContext context) => InkWell(
        onTap: () {
          Clipboard.setData(ClipboardData(text: value));
          ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('$label copied')));
        },
        child: Padding(
          padding: const EdgeInsets.symmetric(vertical: 2),
          child: Row(children: [
            SizedBox(width: 92, child: Text(label, style: ALTTypography.bodySmall.copyWith(fontWeight: FontWeight.w600))),
            Expanded(child: Text(shown, style: ALTTypography.bodySmall.copyWith(fontFamily: 'monospace'))),
            const Icon(Icons.copy, size: 14),
          ]),
        ),
      );
}
