import 'package:alt_account/alt_account.dart';
import 'package:alter/shared/ui/ui.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  tearDown(() => AltDesignController.current.value = AltDesign.fallback);

  Future<void> show(WidgetTester tester, AltDesign design) async {
    AltDesignController.current.value = design;
    await tester.pumpWidget(MaterialApp(
      key: ValueKey(design),
      home: Scaffold(
        body: Column(children: [
          const PageHeader(title: 'Studio', eyebrow: 'Your AI'),
          const SectionLabel('Across ALT'),
          Btn('Save', onTap: () {}),
        ]),
      ),
    ));
  }

  testWidgets('Skills writes labels in sentence case and drops the label above a title', (tester) async {
    await show(tester, AltDesign.skills);
    expect(find.text('Across ALT'), findsOneWidget);
    expect(find.text('YOUR AI'), findsNothing);
    expect(find.text('Save'), findsOneWidget);
  });

  testWidgets('Original and Motion keep the earlier capitals and the label above the title', (tester) async {
    for (final d in [AltDesign.original, AltDesign.motion]) {
      await show(tester, d);
      expect(find.text('ACROSS ALT'), findsOneWidget);
      expect(find.text('YOUR AI'), findsOneWidget);
    }
  });
}
