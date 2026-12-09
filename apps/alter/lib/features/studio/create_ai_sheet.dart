import 'package:alt_account/alt_account.dart';
import 'package:flutter/material.dart';

import '../../core/alt/ai_api.dart';
import '../../core/alt/alt_session.dart';
import '../../core/theme/ds.dart';
import '../../shared/ui/ui.dart';

/// Another AI on the same ALT account (owner's request, 2026-12-09: a person may have several, e.g. "Wamiq's ALT"
/// and "Study Buddy"). Its own name, handle and consents; it starts as a draft with nothing learned, and Studio
/// switches to it. Returns the new AI, or null if the person closed the sheet.
Future<AltAi?> showCreateAiSheet(BuildContext context) => showModalBottomSheet<AltAi>(
      context: context,
      useRootNavigator: true, // above the tab bar
      isScrollControlled: true,
      backgroundColor: Ds.sheet,
      builder: (_) => const _CreateAiSheet(),
    );

class _CreateAiSheet extends StatefulWidget {
  const _CreateAiSheet();

  @override
  State<_CreateAiSheet> createState() => _CreateAiSheetState();
}

class _CreateAiSheetState extends State<_CreateAiSheet> {
  final _name = TextEditingController();
  final _handle = TextEditingController();
  final _about = TextEditingController();
  // The handle follows the name until the person edits it.
  bool _handleEdited = false;
  bool _busy = false;
  String? _error;
  // Module 8: nothing is assumed; each is the person's own choice, and can be changed later in Teach.
  final Map<String, bool> _consents = {
    'persona_training': false,
    'third_party_processing': false,
    'public_deployment': false,
    'interaction_learning': false,
  };

  static const _consentText = {
    'persona_training': ('Learn from my data', 'Needed to build and train it'),
    'third_party_processing': ('Use an AI provider', 'Needed for it to answer before it is trained'),
    'public_deployment': ('Appear on ALTERA and ALTAR', 'Only once it is verified'),
    'interaction_learning': ('Suggest memories from chats', 'You approve each one'),
  };

  @override
  void initState() {
    super.initState();
    _name.addListener(() {
      if (!_handleEdited) _handle.text = _suggestHandle(_name.text);
      setState(() {});
    });
  }

  @override
  void dispose() {
    _name.dispose();
    _handle.dispose();
    _about.dispose();
    super.dispose();
  }

  /// "Study Buddy" → "wamiq.studybuddy" (the owner's handle first, so it is easy to tell whose AI it is).
  static String _suggestHandle(String name) {
    final me = (altAccount.currentUser.value?.handle ?? 'me').toLowerCase();
    final part = name.toLowerCase().replaceAll(RegExp(r'[^a-z0-9]'), '');
    if (part.isEmpty) return '';
    final h = '$me.$part';
    return h.length > 30 ? h.substring(0, 30) : h;
  }

  Future<void> _create() async {
    final name = _name.text.trim();
    final handle = _handle.text.trim().replaceFirst('@', '');
    if (name.isEmpty) return setState(() => _error = 'Give your AI a name.');
    if (!RegExp(r'^[A-Za-z0-9_.]{3,30}$').hasMatch(handle)) {
      return setState(() => _error = 'A handle has 3 to 30 letters, numbers, dots or underscores.');
    }
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final ai = await aiApi.create(
        name: name,
        handle: handle,
        onboarding: {if (_about.text.trim().isNotEmpty) 'about': _about.text.trim()},
        consents: Map.of(_consents),
      );
      await loadAccountAis();
      await switchAi(ai.id);
      if (mounted) Navigator.pop(context, ai);
    } on AltApiException catch (e) {
      if (mounted) setState(() => _error = e.code == 'HANDLE_TAKEN' ? 'That handle is taken. Try another.' : e.message);
    } catch (_) {
      if (mounted) setState(() => _error = 'Could not reach ALT. Try again.');
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: EdgeInsets.only(bottom: MediaQuery.of(context).viewInsets.bottom),
      child: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.fromLTRB(Ds.gutter, 20, Ds.gutter, 16),
          child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            Text('Create a new AI', style: Ds.title2),
            const SizedBox(height: 6),
            Text('It has its own name, data, versions and identity token. It starts empty: teach it, test it, then train it.', style: Ds.callout),
            const SizedBox(height: 18),
            TextField(controller: _name, maxLength: 80, autofocus: true, textCapitalization: TextCapitalization.words, style: Ds.body, decoration: const InputDecoration(labelText: 'Name', hintText: 'e.g. Study Buddy')),
            const SizedBox(height: 8),
            TextField(
              controller: _handle,
              maxLength: 30,
              style: Ds.body,
              onChanged: (_) => _handleEdited = true,
              decoration: const InputDecoration(labelText: 'Handle', prefixText: '@', helperText: 'How people find it on ALTERA and ALTAR'),
            ),
            const SizedBox(height: 8),
            TextField(controller: _about, maxLength: 1000, minLines: 2, maxLines: 4, style: Ds.body, decoration: const InputDecoration(labelText: 'What is it for? (optional)', hintText: 'Helps me revise for exams in my own words')),
            const SizedBox(height: 14),
            Text('YOUR CONSENT FOR THIS AI', style: Ds.overline.copyWith(fontSize: 10)),
            const SizedBox(height: 6),
            Group(children: [
              for (final e in _consentText.entries)
                ListRow(
                  title: e.value.$1,
                  subtitle: e.value.$2,
                  trailing: Switch(value: _consents[e.key]!, onChanged: _busy ? null : (v) => setState(() => _consents[e.key] = v)),
                ),
            ]),
            if (_error != null) ...[
              const SizedBox(height: 12),
              Text(_error!, style: Ds.caption.copyWith(color: Ds.rose)),
            ],
            const SizedBox(height: 18),
            Btn(_busy ? 'Creating…' : 'Create', icon: Icons.add_rounded, expand: true, loading: _busy, onTap: _busy || _name.text.trim().isEmpty ? null : _create),
          ]),
        ),
      ),
    );
  }
}
