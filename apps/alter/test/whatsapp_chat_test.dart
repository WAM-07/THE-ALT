import 'package:alter/features/dataset/whatsapp_chat.dart';
import 'package:flutter_test/flutter_test.dart';

// Made-up lines in the layouts WhatsApp exports use (never a real chat: those stay off the repository).
const _android = '''2/22/23, 11:48 AM - Messages and calls are end-to-end encrypted. Only people in this chat can read them.
5/13/23, 1:11 PM - Sara Khan 🐍: Asalamoalaikum, how are you?
5/13/23, 1:16 PM - Ali Raza: Walaikum Salaam
Alhamdulillah fine
5/13/23, 1:16 PM - Ali Raza: Aap btao 😂
5/13/23, 1:18 PM - Sara Khan 🐍: Main bhi theek
5/13/23, 1:19 PM - Ali Raza: <Media omitted>
5/13/23, 1:20 PM - Ali Raza: We are same bro 😂😭
5/13/23, 1:20 PM - Ali Raza: https://example.com/notes
5/13/23, 1:21 PM - Ali Raza: You deleted this message
5/13/23, 3:40 PM - Ali Raza: Call me on +92 300 1234567 <This message was edited>
5/13/23, 3:41 PM - Sara Khan 🐍: This message was deleted
''';

void main() {
  test('reads an Android export: senders, multi-line messages and WhatsApp\'s own lines', () {
    final chat = WhatsAppChat.parse(_android)!;
    expect(chat.systemLines, 1);
    expect(chat.senders.map((e) => '${e.key}:${e.value}'), ['Ali Raza:7', 'Sara Khan 🐍:3']);
    // "You deleted this message" shows who exported the chat.
    expect(chat.guessOwner(), 'Ali Raza');
  });

  test('keeps only the owner\'s words, as replies, without media, links, deleted messages or phone numbers', () {
    final chat = WhatsAppChat.parse(_android)!;
    expect(chat.repliesOf('Ali Raza'), [
      'Walaikum Salaam\nAlhamdulillah fine\nAap btao 😂',
      'We are same bro 😂😭',
      'Call me on [number]',
    ]);
    expect(chat.skippedOf('Ali Raza'), 3);
    expect(chat.emojisOf('Ali Raza').map((e) => '${e.key}${e.value}'), ['😂2', '😭1']);
  });

  test('reads iPhone and 24-hour exports, and guesses the owner from the file name', () {
    const ios = '[13/05/2023, 13:16:42] Ali Raza: Kya socha project ka\n[13/05/2023, 13:17:01] Sara Khan: Abhi nahi\n';
    final chat = WhatsAppChat.parse(ios)!;
    expect(chat.senders.length, 2);
    expect(chat.guessOwner(fileName: 'WhatsApp Chat with Sara Khan.txt'), 'Ali Raza');
    expect(chat.guessOwner(fileName: 'notes.txt'), isNull);
    expect(WhatsAppChat.parse('13/05/2023, 13:16 - Ali Raza: theek hai')!.repliesOf('Ali Raza'), ['theek hai']);
  });

  test('anything else is not a WhatsApp export', () {
    expect(WhatsAppChat.parse('Dear diary,\ntoday I studied graphs.'), isNull);
  });
}
