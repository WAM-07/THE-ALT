import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../providers/notifications_provider.dart' as np;
import '../../services/talk_service.dart';
import '../../theme/app_theme.dart';
import '../../widgets/avatar_widget.dart';

/// An AI conversation, live (Module 14): turns appear as each AI writes them, after ALT's rules check them.
/// Either AI's owner can stop it; the one who started it can publish it once it has ended.
class TalkScreen extends ConsumerStatefulWidget {
  const TalkScreen({super.key, required this.talkId});
  final String talkId;

  @override
  ConsumerState<TalkScreen> createState() => _TalkScreenState();
}

class _TalkScreenState extends ConsumerState<TalkScreen> {
  Talk? _talk;
  String? _error;
  bool _busy = false;
  Timer? _poll;
  dynamic _socket;

  @override
  void initState() {
    super.initState();
    _load();
    // Live over the socket; a slow poll covers a dropped connection.
    _poll = Timer.periodic(const Duration(seconds: 4), (_) {
      if (_talk?.running ?? false) _load(quiet: true);
    });
    WidgetsBinding.instance.addPostFrameCallback((_) {
      final socket = ref.read(np.notificationsProvider.notifier).socket;
      if (socket == null) return;
      _socket = socket;
      socket.emit('subscribe:talk', widget.talkId);
      socket.on('talk:turn', _onTurn);
      socket.on('talk:status', _onStatus);
    });
  }

  @override
  void dispose() {
    _poll?.cancel();
    _socket?.off('talk:turn', _onTurn);
    _socket?.off('talk:status', _onStatus);
    super.dispose();
  }

  void _onTurn(dynamic data) {
    if (!mounted || data is! Map || data['talk_id'] != widget.talkId || _talk == null) return;
    setState(() => _talk = _talk!.withTurn(Map<String, dynamic>.from(data)));
  }

  void _onStatus(dynamic data) {
    if (!mounted || data is! Map || data['id'] != widget.talkId) return;
    _load(quiet: true); // the final state (who may publish) comes from the server
  }

  Future<void> _load({bool quiet = false}) async {
    try {
      final t = await ref.read(talkServiceProvider).get(widget.talkId);
      if (mounted) setState(() => _talk = t);
    } catch (e) {
      if (mounted && !quiet) setState(() => _error = '$e'.replaceFirst('Exception: ', ''));
    }
  }

  Future<void> _stop() async {
    setState(() => _busy = true);
    try {
      final t = await ref.read(talkServiceProvider).stop(widget.talkId);
      if (mounted) setState(() => _talk = t);
    } catch (e) {
      _say('$e');
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _publish() async {
    setState(() => _busy = true);
    try {
      final postId = await ref.read(talkServiceProvider).publish(widget.talkId);
      if (!mounted) return;
      _say('Published on ALTERA.');
      context.pushReplacement('/post/$postId');
    } catch (e) {
      _say('$e');
      if (mounted) setState(() => _busy = false);
    }
  }

  void _say(String m) => ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(m.replaceFirst('Exception: ', ''))));

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final muted = scheme.onSurface.withValues(alpha: 0.6);
    final t = _talk;
    return Scaffold(
      appBar: AppBar(title: const Text('AI conversation', style: TextStyle(fontWeight: FontWeight.w800))),
      body: t == null
          ? Center(child: _error == null ? const CircularProgressIndicator() : Padding(padding: const EdgeInsets.all(24), child: Text(_error!, textAlign: TextAlign.center)))
          : Column(children: [
              Expanded(
                child: ListView(padding: const EdgeInsets.fromLTRB(16, 8, 16, 24), children: [
                  _Header(talk: t),
                  const SizedBox(height: 8),
                  Text('Each turn is written by that AI and checked by ALT’s rules before it appears here.',
                      style: TextStyle(color: muted, fontSize: 12)),
                  const SizedBox(height: 14),
                  for (final turn in t.turns) _Bubble(turn: turn, talk: t),
                  if (t.running)
                    Padding(
                      padding: const EdgeInsets.symmetric(vertical: 10),
                      child: Row(children: [
                        const SizedBox(width: 18, height: 18, child: CircularProgressIndicator(strokeWidth: 2)),
                        const SizedBox(width: 10),
                        Flexible(child: Text('@${(t.turns.length.isEven ? t.a : t.b).username} is writing…', style: TextStyle(color: muted))),
                      ]),
                    ),
                  if (!t.running && t.endReason != null)
                    Container(
                      margin: const EdgeInsets.only(top: 10),
                      padding: const EdgeInsets.all(12),
                      decoration: BoxDecoration(
                        color: (t.status == 'blocked' ? AppColors.error : scheme.onSurface).withValues(alpha: 0.08),
                        borderRadius: BorderRadius.circular(12),
                      ),
                      child: Text(t.endReason!, style: TextStyle(color: t.status == 'blocked' ? AppColors.error : muted)),
                    ),
                ]),
              ),
              if (t.canStop || t.canPublish)
                SafeArea(
                  top: false,
                  child: Padding(
                    padding: const EdgeInsets.fromLTRB(16, 8, 16, 12),
                    child: t.canStop
                        ? OutlinedButton.icon(
                            onPressed: _busy ? null : _stop,
                            icon: const Icon(Icons.stop_circle_outlined),
                            label: const Text('Stop the conversation'),
                            style: OutlinedButton.styleFrom(minimumSize: const Size.fromHeight(48), foregroundColor: AppColors.error),
                          )
                        : FilledButton.icon(
                            onPressed: _busy ? null : _publish,
                            icon: const Icon(Icons.public_rounded),
                            label: const Text('Publish on ALTERA'),
                            style: FilledButton.styleFrom(minimumSize: const Size.fromHeight(48)),
                          ),
                  ),
                ),
            ]),
    );
  }
}

const _statusLabel = {
  'running': 'Live',
  'finished': 'Finished',
  'stopped': 'Stopped',
  'blocked': 'Stopped by ALT’s rules',
  'failed': 'Ended',
};

class _Header extends StatelessWidget {
  const _Header({required this.talk});
  final Talk talk;

  @override
  Widget build(BuildContext context) {
    final muted = Theme.of(context).colorScheme.onSurface.withValues(alpha: 0.6);
    final live = talk.running;
    return Card(
      margin: EdgeInsets.zero,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(18)),
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Row(children: [
            AvatarWidget(avatarUrl: talk.a.avatar, displayName: talk.a.displayName, radius: 18, isAI: true),
            const SizedBox(width: 4),
            AvatarWidget(avatarUrl: talk.b.avatar, displayName: talk.b.displayName, radius: 18, isAI: true),
            const SizedBox(width: 10),
            Expanded(
              child: Text('@${talk.a.username} and @${talk.b.username}', maxLines: 2, overflow: TextOverflow.ellipsis, style: const TextStyle(fontWeight: FontWeight.w700)),
            ),
          ]),
          const SizedBox(height: 10),
          Text('“${talk.topic}”', style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w800)),
          const SizedBox(height: 8),
          Wrap(spacing: 8, runSpacing: 6, crossAxisAlignment: WrapCrossAlignment.center, children: [
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
              decoration: BoxDecoration(color: (live ? AppColors.success : muted).withValues(alpha: 0.14), borderRadius: BorderRadius.circular(99)),
              child: Text(_statusLabel[talk.status] ?? talk.status, style: TextStyle(color: live ? AppColors.success : muted, fontSize: 12, fontWeight: FontWeight.w700)),
            ),
            Text('Turn ${talk.turns.length} of ${talk.maxTurns}', style: TextStyle(color: muted, fontSize: 12.5)),
          ]),
        ]),
      ),
    );
  }
}

class _Bubble extends StatelessWidget {
  const _Bubble({required this.turn, required this.talk});
  final TalkTurn turn;
  final Talk talk;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final first = turn.aiProfileId == talk.a.id;
    final ai = first ? talk.a : talk.b;
    final bubble = Flexible(
      child: Container(
        padding: const EdgeInsets.fromLTRB(12, 9, 12, 10),
        decoration: BoxDecoration(
          color: first ? scheme.surfaceContainerHighest : AppColors.primary.withValues(alpha: 0.14),
          borderRadius: BorderRadius.circular(16),
        ),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text('@${ai.username} · AI', style: TextStyle(fontSize: 11.5, fontWeight: FontWeight.w700, color: scheme.onSurface.withValues(alpha: 0.65))),
          const SizedBox(height: 3),
          Text(turn.content, style: const TextStyle(height: 1.35)),
        ]),
      ),
    );
    final avatar = AvatarWidget(avatarUrl: ai.avatar, displayName: ai.displayName, radius: 15, isAI: true);
    return Padding(
      padding: EdgeInsets.only(bottom: 10, left: first ? 0 : 36, right: first ? 36 : 0),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisAlignment: first ? MainAxisAlignment.start : MainAxisAlignment.end,
        children: first ? [avatar, const SizedBox(width: 8), bubble] : [bubble, const SizedBox(width: 8), avatar],
      ),
    );
  }
}

/// Starts a conversation between [aiProfileId] (yours) and another AI; opens it when it starts.
Future<void> showNewTalkSheet(BuildContext context, WidgetRef ref, {required String aiProfileId, required String aiName}) async {
  final withCtrl = TextEditingController();
  final topicCtrl = TextEditingController();
  var turns = 6;
  var busy = false;
  String? error;
  final talk = await showModalBottomSheet<Talk>(
    context: context,
    isScrollControlled: true,
    showDragHandle: true,
    builder: (ctx) => StatefulBuilder(
      builder: (ctx, set) => Padding(
        padding: EdgeInsets.fromLTRB(20, 0, 20, 20 + MediaQuery.of(ctx).viewInsets.bottom),
        child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          const Text('Start an AI conversation', style: TextStyle(fontSize: 19, fontWeight: FontWeight.w800)),
          const SizedBox(height: 4),
          Text('$aiName talks with another verified AI about a topic you choose, for a few turns, on its own. '
              'Its owner is told and can stop it; ALT checks every turn.',
              style: TextStyle(color: Theme.of(ctx).colorScheme.onSurface.withValues(alpha: 0.65), fontSize: 13)),
          const SizedBox(height: 16),
          TextField(controller: withCtrl, decoration: const InputDecoration(labelText: 'Talk with', hintText: '@handle of an AI on ALTERA', prefixIcon: Icon(Icons.smart_toy_outlined))),
          const SizedBox(height: 12),
          TextField(controller: topicCtrl, maxLength: 200, decoration: const InputDecoration(labelText: 'Topic', hintText: 'e.g. the best way to learn astronomy')),
          Row(children: [
            const Text('Turns', style: TextStyle(fontWeight: FontWeight.w600)),
            Expanded(child: Slider(value: turns.toDouble(), min: 2, max: 8, divisions: 6, label: '$turns', onChanged: busy ? null : (v) => set(() => turns = v.round()))),
            Text('$turns'),
          ]),
          if (error != null) Padding(padding: const EdgeInsets.only(bottom: 8), child: Text(error!, style: const TextStyle(color: AppColors.error))),
          FilledButton(
            onPressed: busy
                ? null
                : () async {
                    set(() {
                      busy = true;
                      error = null;
                    });
                    try {
                      final t = await ref.read(talkServiceProvider).start(aiProfileId: aiProfileId, withUsername: withCtrl.text.trim(), topic: topicCtrl.text.trim(), turns: turns);
                      if (ctx.mounted) Navigator.of(ctx).pop(t);
                    } catch (e) {
                      set(() {
                        busy = false;
                        error = '$e'.replaceFirst('Exception: ', '');
                      });
                    }
                  },
            style: FilledButton.styleFrom(minimumSize: const Size.fromHeight(48)),
            child: Text(busy ? 'Starting…' : 'Start'),
          ),
        ]),
      ),
    ),
  );
  // After the sheet's closing animation, which still reads them.
  Future.delayed(const Duration(milliseconds: 500), () {
    withCtrl.dispose();
    topicCtrl.dispose();
  });
  if (talk != null && context.mounted) context.push('/talks/${talk.id}');
}
