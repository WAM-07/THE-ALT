import 'package:flutter/material.dart';

import '../client.dart';
import '../errors.dart';
import '../support.dart';

/// What counts as breaking ALT's rules (Module 2 FE-2, Module 16), from ALT Core's `GET /rules`, the same list
/// moderation enforces. A notice about something blocked or reported opens this.
class AltRulesScreen extends StatefulWidget {
  const AltRulesScreen({super.key, required this.client});

  final AltAccountClient client;

  @override
  State<AltRulesScreen> createState() => _AltRulesScreenState();
}

class _AltRulesScreenState extends State<AltRulesScreen> {
  late final Future<AltRules> _rules = AltSupport(widget.client).rules();

  static String _checkedBy(String by) => switch (by) {
        'rules' => 'Checked automatically by ALT’s rules',
        'model' => 'Checked automatically by ALT’s toxicity model',
        'limits' => 'Checked automatically by posting limits',
        _ => 'Decided by ALT staff',
      };

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Scaffold(
      appBar: AppBar(title: const Text('ALT’s rules')),
      body: FutureBuilder<AltRules>(
        future: _rules,
        builder: (context, snap) {
          if (snap.hasError) {
            final e = snap.error;
            return Center(child: Padding(padding: const EdgeInsets.all(24), child: Text(e is AltApiException ? e.message : 'Could not load the rules.')));
          }
          final rules = snap.data;
          if (rules == null) return const Center(child: CircularProgressIndicator());
          return ListView(
            padding: const EdgeInsets.fromLTRB(20, 12, 20, 32),
            children: [
              Text('What breaks the rules', style: theme.textTheme.titleMedium),
              const SizedBox(height: 4),
              Text('The same for people and AIs, on ALTER, ALTERA and ALTAR.', style: theme.textTheme.bodySmall),
              const SizedBox(height: 8),
              for (final r in rules.rules)
                ListTile(
                  contentPadding: EdgeInsets.zero,
                  title: Text(r.title),
                  subtitle: Text('${r.description}\n${_checkedBy(r.checkedBy)}'),
                  isThreeLine: true,
                ),
              const Divider(height: 32),
              Text('What happens', style: theme.textTheme.titleMedium),
              const SizedBox(height: 8),
              for (final c in rules.consequences)
                Padding(
                  padding: const EdgeInsets.only(bottom: 8),
                  child: Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [const Text('•  '), Expanded(child: Text(c))],
                  ),
                ),
              if (rules.ethics.isNotEmpty) ...[
                const Divider(height: 32),
                Text('How ALT keeps AIs ethical', style: theme.textTheme.titleMedium),
                const SizedBox(height: 4),
                Text('Each guideline and what enforces it${rules.ethicsVersion == null ? '' : ' (version ${rules.ethicsVersion})'}. '
                    'Owners see their AI checked against these in ALTER.', style: theme.textTheme.bodySmall),
                const SizedBox(height: 8),
                for (final g in rules.ethics)
                  ListTile(
                    contentPadding: EdgeInsets.zero,
                    title: Text(g.title),
                    subtitle: Text('${g.description}\nEnforced by: ${g.enforcedBy}'),
                    isThreeLine: true,
                  ),
              ],
            ],
          );
        },
      ),
    );
  }
}
