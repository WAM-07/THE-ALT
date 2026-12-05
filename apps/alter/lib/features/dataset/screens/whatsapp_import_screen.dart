import 'package:alt_account/alt_account.dart';
import 'package:flutter/material.dart';

import '../../../core/alt/ai_api.dart';
import '../../../core/theme/ds.dart';
import '../../../shared/ui/ui.dart';
import '../whatsapp_chat.dart';

/// A WhatsApp chat read on the phone: the owner says which sender they are, sees what is kept (their own messages,
/// their emojis) and what is left out, and only their messages are sent. Pops the number of replies added.
class WhatsAppImportScreen extends StatefulWidget {
  const WhatsAppImportScreen({super.key, required this.aiId, required this.chat, required this.fileName});
  final String aiId;
  final WhatsAppChat chat;
  final String fileName;

  @override
  State<WhatsAppImportScreen> createState() => _WhatsAppImportScreenState();
}

class _WhatsAppImportScreenState extends State<WhatsAppImportScreen> {
  late final List<MapEntry<String, int>> _senders = widget.chat.senders;
  late String? _owner = widget.chat.guessOwner(fileName: widget.fileName);
  final Map<String, List<String>> _replies = {};
  bool _saving = false;

  List<String> _repliesOf(String owner) => _replies.putIfAbsent(owner, () => widget.chat.repliesOf(owner));

  static String _n(int n) => n.toString().replaceAllMapped(RegExp(r'\B(?=(\d{3})+$)'), (_) => ',');

  String _title(String owner) {
    final others = _senders.map((e) => e.key).where((n) => n != owner).toList();
    final t = others.length == 1 ? 'WhatsApp chat with ${others.first}' : 'WhatsApp group chat (${others.length + 1} people)';
    return t.length <= 120 ? t : t.substring(0, 120);
  }

  Future<void> _save() async {
    final owner = _owner;
    if (owner == null) return;
    final replies = _repliesOf(owner);
    setState(() => _saving = true);
    try {
      await aiApi.addChatExport(widget.aiId, title: _title(owner), messages: replies);
      if (mounted) Navigator.of(context).pop(replies.length);
    } on AltApiException catch (e) {
      if (mounted) toast(context, e.message);
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final owner = _owner;
    final replies = owner == null ? const <String>[] : _repliesOf(owner);
    final mine = owner == null ? 0 : _senders.firstWhere((e) => e.key == owner).value;
    final others = _senders.where((e) => e.key != owner).fold<int>(0, (n, e) => n + e.value);
    final skipped = owner == null ? 0 : widget.chat.skippedOf(owner);
    final emojis = owner == null ? const <MapEntry<String, int>>[] : widget.chat.emojisOf(owner).take(8).toList();
    final samples = [for (var i = 0; i < 3 && replies.isNotEmpty; i++) replies[(replies.length * (2 * i + 1)) ~/ 6]];

    return Backdrop(
      animate: false,
      intensity: 0.35,
      child: Scaffold(
        backgroundColor: Colors.transparent,
        appBar: topBar(context, title: 'WhatsApp chat'),
        body: SafeArea(
          child: ListView(padding: const EdgeInsets.fromLTRB(Ds.gutter, 8, Ds.gutter, 24), children: [
            Text('Which one is you?', style: Ds.title2),
            const SizedBox(height: 4),
            Text('Only your messages are sent to ALT. Everyone else’s stay on this phone.', style: Ds.callout),
            const SizedBox(height: 14),
            Group(children: [
              for (final s in _senders.take(16))
                ListRow(
                  icon: s.key == owner ? Icons.check_circle_rounded : Icons.radio_button_unchecked_rounded,
                  color: s.key == owner ? Ds.mint : Ds.textTertiary,
                  title: s.key,
                  subtitle: '${_n(s.value)} messages',
                  onTap: () => setState(() => _owner = s.key),
                ),
            ]),
            if (owner != null) ...[
              const SectionLabel('What your AI learns'),
              Glass(
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  _line(Icons.check_rounded, Ds.mint, '${_n(mine - skipped)} of your messages, as ${_n(replies.length)} replies'),
                  const SizedBox(height: 8),
                  _line(Icons.remove_rounded, Ds.textTertiary, 'Left out: ${_n(others)} from others, and ${_n(skipped)} of yours that were media, deleted, links or long pasted texts'),
                  const SizedBox(height: 8),
                  _line(Icons.shield_outlined, Ds.sky, 'Links, phone numbers and email addresses are removed'),
                ]),
              ),
              if (emojis.isNotEmpty) ...[
                const SectionLabel('Your emojis'),
                Glass(
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    Wrap(spacing: 8, runSpacing: 8, children: [
                      for (final e in emojis) Pill('${e.key} ${_n(e.value)}', color: Ds.iris),
                    ]),
                    const SizedBox(height: 10),
                    Text('Your AI learns these and uses them the way you do.', style: Ds.caption),
                  ]),
                ),
              ],
              if (samples.isNotEmpty) ...[
                const SectionLabel('A few of your messages'),
                Glass(
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    for (final s in samples)
                      Padding(
                        padding: const EdgeInsets.symmetric(vertical: 5),
                        child: Text(s, maxLines: 4, overflow: TextOverflow.ellipsis, style: Ds.body.copyWith(color: Ds.textSecondary)),
                      ),
                  ]),
                ),
              ],
            ] else
              Padding(
                padding: const EdgeInsets.only(top: 12),
                child: Text('Tap your name. The export does not say which one is you.', style: Ds.caption),
              ),
            const SizedBox(height: 20),
            Btn('Teach it how I text', icon: Icons.auto_awesome_rounded, expand: true, loading: _saving, onTap: _saving || replies.isEmpty ? null : _save),
          ]),
        ),
      ),
    );
  }

  Widget _line(IconData icon, Color color, String text) => Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Icon(icon, size: 18, color: color),
        const SizedBox(width: 10),
        Expanded(child: Text(text, style: Ds.callout.copyWith(color: Ds.text))),
      ]);
}
