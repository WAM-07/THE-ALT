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
    final persona = ((d['persona'] as List?) ?? []).map((e) => Map<String, dynamic>.from(e as Map)).toList();
    final data = Map<String, dynamic>.from(d['data'] as Map);
    final mem = Map<String, dynamic>.from(d['memories'] as Map);
    String line(Map<String, dynamic> p) {
      final added = (p['added'] as List?)?.join(', ');
      final removed = (p['removed'] as List?)?.join(', ');
      if (added != null || removed != null) return '${p['field']}: ${[if (added?.isNotEmpty == true) '+ $added', if (removed?.isNotEmpty == true) '− $removed'].join('  ')}';
      return '${p['field']}: ${p['from'] ?? '—'} → ${p['to'] ?? '—'}';
    }

    await showModalBottomSheet<void>(
      context: context,
      backgroundColor: Ds.sheet,
      isScrollControlled: true,
      builder: (ctx) => SafeArea(
        child: Padding(
          padding: const EdgeInsets.fromLTRB(20, 20, 20, 12),
          child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text('v${(d['from'] as Map)['version']} → v${v.version}', style: Ds.title2),
            const SizedBox(height: 12),
            Text('PERSONALITY', style: Ds.overline.copyWith(fontSize: 10)),
            const SizedBox(height: 4),
            if (persona.isEmpty) Text('No changes', style: Ds.callout) else for (final p in persona) Text(line(p), style: Ds.callout),
            const SizedBox(height: 12),
            Text('DATA', style: Ds.overline.copyWith(fontSize: 10)),
            const SizedBox(height: 4),
            Text('${(data['added'] as List).length} added · ${(data['removed'] as List).length} removed · ${data['unchanged']} unchanged', style: Ds.callout),
            Text('Memories: ${mem['from']} → ${mem['to']}', style: Ds.callout),
            if (d['engineChanged'] == true) ...[
              const SizedBox(height: 12),
              Text('ENGINE', style: Ds.overline.copyWith(fontSize: 10)),
              Text('${(d['from'] as Map)['engine']} → ${(d['to'] as Map)['engine']}${(d['to'] as Map)['training'] == 'simulated' ? ' (simulated training)' : ''}', style: Ds.callout),
            ],
          ]),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final ai = currentAi.value;
    final versions = _versions;
    // Only a trained version newer than the one on-chain can be published, and only once the AI has its identity token.
    final publishable = ai != null && ai.verified && versions != null ? versions.takeWhile((v) => !v.published).where((v) => v.trained).firstOrNull : null;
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
                        const SizedBox(width: 8),
                        _Badge(
                          v.current ? 'Live everywhere' : (v.published ? 'On-chain' : 'Built'),
                          v.current ? ALTColors.jadeSurge : (v.published ? ALTColors.skyFlux : ALTColors.solarEmber),
                        ),
                        const Spacer(),
                        Text(_date(v.createdAt), style: ALTTypography.bodySmall),
                      ]),
                      const SizedBox(height: 6),
                      Text('${v.datasets} data item${v.datasets == 1 ? '' : 's'} · ${v.memories} memor${v.memories == 1 ? 'y' : 'ies'} · ${v.trained ? (v.simulated ? 'simulated training' : (v.training == 'local' ? 'trained locally' : 'trained')) : 'not trained'}', style: ALTTypography.bodySmall),
                      const SizedBox(height: 6),
                      _CopyRow(label: 'Manifest', value: v.manifestCid, shown: _short(v.manifestCid)),
                      if (v.onchainTx != null && !v.onchainTx!.startsWith('adopted')) _CopyRow(label: 'Transaction', value: v.onchainTx!, shown: _short(v.onchainTx!)),
                      Row(children: [
                        TextButton.icon(
                          onPressed: () => launchUrl(Uri.parse(v.manifestUrl), mode: LaunchMode.externalApplication),
                          icon: const Icon(Icons.open_in_new, size: 18),
                          label: const Text('View manifest'),
                        ),
                        if (v.id != versions?.last.id)
                          TextButton.icon(onPressed: () => _showDiff(v), icon: const Icon(Icons.compare_arrows_rounded, size: 18), label: const Text('What changed')),
                        const Spacer(),
                        if (publishable?.id == v.id)
                          FilledButton(onPressed: _busy ? null : () => _publish(ai!, v), child: Text('Publish v${v.version}')),
                      ]),
                      if (!v.published && !v.trained)
                        Text('Not trained: a snapshot to test. Only a trained version can go on-chain (Studio › Train).', style: ALTTypography.bodySmall)
                      else if (!v.published && ai != null && !ai.verified && v.id == versions!.first.id)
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
