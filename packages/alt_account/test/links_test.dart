import 'package:alt_account/alt_account.dart';
import 'package:flutter_test/flutter_test.dart';

/// Module 2: a notification's link says where tapping it goes, and only ALT's own links are followed.
void main() {
  test('reads ALT links: an app screen, an appeal, a case, the rules', () {
    final training = AltLink.parse('alter://training')!;
    expect((training.app, training.platform, training.path), ('alter', AltPlatform.alter, 'training'));
    expect(AltLink.parse('altera://messages/abc-1')!.segments, ['messages', 'abc-1']);
    expect(AltLink.parse('alt://support/appeal/42')!.appealOf, 42);
    expect(AltLink.parse('alt://support/case/7')!.caseNumber, 7);
    expect(AltLink.parse('alt://support/case/7')!.appealOf, isNull);
    expect(AltLink.parse('alt://rules')!.platform, isNull);
  });

  test("an older notification's bare path is ALTAR's", () {
    final wallet = AltLink.parse('/wallet')!;
    expect((wallet.platform, wallet.path), (AltPlatform.altar, 'wallet'));
  });

  test('never follows a link that is not an ALT link', () {
    for (final link in [null, '', 'https://evil.example/login', 'javascript:alert(1)', 'intent://x', 'alter:training', 'alt://support/../../etc"']) {
      expect(AltLink.parse(link), isNull, reason: link);
    }
  });
}
