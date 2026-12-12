import 'package:alt_account/alt_account.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  testWidgets('holding a message opens Copy, Report and the reactions; choosing one closes the menu', (tester) async {
    final key = GlobalKey();
    final picked = <String?>[];
    var copied = 0;
    await tester.pumpWidget(MaterialApp(
      home: Scaffold(
        body: Center(
          child: Builder(
            builder: (context) => GestureDetector(
              onLongPress: () => showAltMessageMenu(
                context,
                anchor: altRectOf(key)!,
                preview: const Text('Lunch at 2?'),
                actions: [
                  AltMenuAction('Copy', Icons.copy_rounded, () => copied++),
                  AltMenuAction('Report', Icons.flag_outlined, () {}, destructive: true),
                ],
                reactions: const ['❤️', '😂', '👍'],
                chosen: '👍',
                onReact: picked.add,
              ),
              child: SizedBox(key: key, width: 200, height: 40, child: const Text('Lunch at 2?')),
            ),
          ),
        ),
      ),
    ));

    await tester.longPress(find.byKey(key));
    await tester.pumpAndSettle();
    expect(find.text('Copy'), findsOneWidget);
    expect(find.text('Report'), findsOneWidget);
    expect(find.text('😂'), findsOneWidget);
    // The lifted copy of the message is shown too.
    expect(find.text('Lunch at 2?'), findsNWidgets(2));

    await tester.tap(find.text('Copy'));
    await tester.pumpAndSettle();
    expect(copied, 1);
    expect(find.text('Report'), findsNothing);

    // Tapping the reaction I already chose takes it back (null); another one is chosen.
    await tester.longPress(find.byKey(key));
    await tester.pumpAndSettle();
    await tester.tap(find.text('👍'));
    await tester.pumpAndSettle();
    await tester.longPress(find.byKey(key));
    await tester.pumpAndSettle();
    await tester.tap(find.text('❤️'));
    await tester.pumpAndSettle();
    expect(picked, [null, '❤️']);
  });

  testWidgets('reaction chips show counts and which one is mine', (tester) async {
    final semantics = tester.ensureSemantics();
    String? tapped;
    await tester.pumpWidget(MaterialApp(
      home: Scaffold(
        body: AltReactionChips(
          reactions: const [(emoji: '❤️', count: 2, mine: true), (emoji: '😂', count: 1, mine: false)],
          onTap: (e) => tapped = e,
        ),
      ),
    ));
    await tester.pumpAndSettle();
    expect(find.text('❤️ 2'), findsOneWidget);
    expect(find.text('😂'), findsOneWidget);
    expect(find.bySemanticsLabel('❤️ 2, yours'), findsOneWidget);
    await tester.tap(find.text('😂'));
    expect(tapped, '😂');
    semantics.dispose();
  });

  testWidgets('a wrong code shakes the field, then it settles where it was', (tester) async {
    final shake = AltShakeController();
    await tester.pumpWidget(MaterialApp(
      home: Scaffold(body: Center(child: AltShake(controller: shake, child: const SizedBox(width: 100, height: 40, child: Text('code'))))),
    ));
    final at = tester.getTopLeft(find.text('code'));
    shake.shake();
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 40));
    expect(tester.getTopLeft(find.text('code')).dx, isNot(at.dx));
    await tester.pumpAndSettle();
    expect(tester.getTopLeft(find.text('code')), at);
  });

  testWidgets('a celebration shows its message and closes itself', (tester) async {
    await tester.pumpWidget(MaterialApp(
      home: Scaffold(
        body: Builder(
          builder: (context) => TextButton(
            onPressed: () => showAltCelebration(context, title: 'Verified', message: 'Your AI is on-chain.', hold: const Duration(seconds: 2)),
            child: const Text('go'),
          ),
        ),
      ),
    ));
    await tester.tap(find.text('go'));
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 600));
    expect(find.text('Verified'), findsOneWidget);
    expect(find.text('Your AI is on-chain.'), findsOneWidget);
    await tester.pump(const Duration(seconds: 3));
    await tester.pumpAndSettle();
    expect(find.text('Verified'), findsNothing);
  });

  testWidgets('list items rise in a few ms apart, and stay still when animations are off', (tester) async {
    await tester.pumpWidget(MaterialApp(
      home: Scaffold(body: Column(children: [for (var i = 0; i < 3; i++) AltEntrance(index: i, child: Text('row $i'))])),
    ));
    await tester.pump(const Duration(milliseconds: 60));
    double opacity(int i) => tester.widget<Opacity>(find.ancestor(of: find.text('row $i'), matching: find.byType(Opacity)).first).opacity;
    expect(opacity(0), greaterThan(opacity(2)));
    await tester.pumpAndSettle();
    expect(opacity(2), 1);

    await tester.pumpWidget(const MaterialApp(
      home: MediaQuery(
        data: MediaQueryData(disableAnimations: true),
        child: Scaffold(body: AltEntrance(key: ValueKey('still'), index: 5, child: Text('still'))),
      ),
    ));
    expect(tester.widget<Opacity>(find.ancestor(of: find.text('still'), matching: find.byType(Opacity)).first).opacity, 1);
  });
}
