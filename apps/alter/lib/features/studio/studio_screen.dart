import 'package:alt_account/alt_account.dart';
import 'package:flutter/material.dart';

import '../../core/alt/ai_api.dart';
import '../../core/alt/alt_session.dart';
import '../../core/theme/ds.dart';
import '../../shared/ui/ui.dart';
import '../dataset/screens/dataset_screen.dart';
import '../persona_interface/screens/chat_screen.dart';
import '../training_manager/screens/training_screen.dart';
import 'create_ai_sheet.dart';

/// Studio (owner, 2026-12-05): where you work on your AI. Test (talk to it, draft or live), Teach (what it learns
/// from) and Train (build versions, pass the checks, deploy it with its identity token). The AI it works on is
/// chosen at the top, from the AIs you own.
class StudioScreen extends StatefulWidget {
  const StudioScreen({super.key, this.tab = 0});

  /// 0 Test, 1 Teach, 2 Train.
  final int tab;

  /// The tab named in a link (`/studio?tab=train`).
  static int tabOf(String? name) => switch (name) {
        'teach' => 1,
        'train' => 2,
        _ => 0,
      };

  @override
  State<StudioScreen> createState() => _StudioScreenState();
}

class _StudioScreenState extends State<StudioScreen> {
  late int _tab = widget.tab;
  // A tab is built the first time it is opened, then kept (its chat and lists stay where they were).
  late final Set<int> _opened = {_tab};

  static const _tabs = ['Test', 'Teach', 'Train'];

  @override
  void didUpdateWidget(StudioScreen old) {
    super.didUpdateWidget(old);
    if (old.tab != widget.tab) _select(widget.tab);
  }

  void _select(int i) => setState(() {
        _tab = i;
        _opened.add(i);
      });

  /// The AIs you own, to switch between, and a new one (owner's request, 2026-12-09).
  Future<void> _pickAi() async {
    final owned = (accountAis.value ?? const <AccountAi>[]).where((a) => a.owned).toList();
    const create = '_create';
    final id = await showModalBottomSheet<String>(
      context: context,
      useRootNavigator: true,
      isScrollControlled: true,
      builder: (ctx) => SafeArea(
        child: ConstrainedBox(
          constraints: BoxConstraints(maxHeight: MediaQuery.of(ctx).size.height * 0.75),
          child: ListView(shrinkWrap: true, padding: const EdgeInsets.fromLTRB(Ds.gutter, 0, Ds.gutter, 16), children: [
            Text('Work on', style: Ds.title2),
            const SizedBox(height: 12),
            Group(children: [
              for (final a in owned)
                Pressable(
                  onTap: () => Navigator.pop(ctx, a.id),
                  child: Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
                    child: Row(children: [
                      AiAvatar(ai: a, size: 40),
                      const SizedBox(width: 14),
                      Expanded(child: Text(a.name, style: Ds.bodyStrong, maxLines: 1, overflow: TextOverflow.ellipsis)),
                      if (a.id == currentAi.value?.id) Icon(Icons.check_rounded, color: Ds.iris),
                    ]),
                  ),
                ),
              ListRow(icon: Icons.add_rounded, title: 'Create a new AI', subtitle: 'Its own name, data and identity', onTap: () => Navigator.pop(ctx, create)),
            ]),
          ]),
        ),
      ),
    );
    if (!mounted || id == null || id == currentAi.value?.id) return;
    if (id == create) {
      final ai = await showCreateAiSheet(context);
      if (ai != null && mounted) {
        _select(1); // a new AI starts empty: Teach is where it begins
        toast(context, '${ai.name} is ready. Add what it should learn, then test and train it.');
      }
      return;
    }
    try {
      await switchAi(id);
    } on AltApiException catch (e) {
      if (mounted) toast(context, e.message);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: Ds.bg,
      body: SafeArea(
        bottom: false,
        child: Column(children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(Ds.gutter, 10, 12, 10),
            child: Row(children: [
              Expanded(child: Text('Studio', style: Ds.title1)),
              ValueListenableBuilder<AltAi?>(
                valueListenable: currentAi,
                builder: (context, ai, _) => ai == null
                    ? const SizedBox.shrink()
                    : Pressable(
                        onTap: _pickAi,
                        child: Container(
                          padding: const EdgeInsets.fromLTRB(4, 4, 10, 4),
                          decoration: BoxDecoration(color: Ds.glassStrong, borderRadius: BorderRadius.circular(22)),
                          child: Row(mainAxisSize: MainAxisSize.min, children: [
                            AiAvatar(ai: ai, size: 30, ring: false),
                            const SizedBox(width: 8),
                            ConstrainedBox(
                              constraints: const BoxConstraints(maxWidth: 140),
                              child: Text(ai.name, maxLines: 1, overflow: TextOverflow.ellipsis, style: Ds.bodyStrong.copyWith(fontSize: 14)),
                            ),
                            Icon(Icons.expand_more_rounded, size: 18, color: Ds.textSecondary),
                          ]),
                        ),
                      ),
              ),
            ]),
          ),
          Padding(
            padding: const EdgeInsets.fromLTRB(Ds.gutter, 0, Ds.gutter, 6),
            child: Container(
              padding: const EdgeInsets.all(3),
              decoration: BoxDecoration(color: Ds.glassStrong, borderRadius: BorderRadius.circular(14)),
              child: Row(children: [
                for (var i = 0; i < _tabs.length; i++)
                  Expanded(
                    child: Semantics(
                      button: true,
                      selected: _tab == i,
                      child: GestureDetector(
                        onTap: () => _select(i),
                        child: AnimatedContainer(
                          duration: Ds.quick,
                          height: 36,
                          alignment: Alignment.center,
                          decoration: BoxDecoration(color: _tab == i ? Ds.bgRaised : Colors.transparent, borderRadius: BorderRadius.circular(11), boxShadow: _tab == i ? Ds.lift : null),
                          child: Text(_tabs[i], style: Ds.bodyStrong.copyWith(fontSize: 14, color: _tab == i ? Ds.text : Ds.textSecondary)),
                        ),
                      ),
                    ),
                  ),
              ]),
            ),
          ),
          Expanded(
            // The three screens draw their own page below this header.
            child: MediaQuery.removePadding(
              context: context,
              removeTop: true,
              child: IndexedStack(index: _tab, children: [
                _opened.contains(0) ? const ChatScreen() : const SizedBox.shrink(),
                _opened.contains(1) ? const DatasetScreen() : const SizedBox.shrink(),
                _opened.contains(2) ? const TrainingScreen() : const SizedBox.shrink(),
              ]),
            ),
          ),
        ]),
      ),
    );
  }
}
