import 'dart:convert';

/// Reads a WhatsApp "Export chat" file (without media) on the phone (owner's request, 2026-12-05). Only the
/// owner's own messages are ever sent to ALT: the other people in the chat stay on the phone.
///
/// Every message starts on a new line with a timestamp and the sender's name; the lines after it, until the
/// next timestamp, belong to the same message. The layouts seen in exports:
///   Android  `5/13/23, 1:16 PM - Tayyab Amir: Aaap btao`        (12-hour clock, a narrow space before PM)
///   Android  `13/05/2023, 13:16 - Tayyab Amir: Aaap btao`       (24-hour clock)
///   iPhone   `[13/05/2023, 13:16:42] Tayyab Amir: Aaap btao`    (the chat comes zipped: pick its _chat.txt)
/// Lines without a sender (`Messages and calls are end-to-end encrypted…`, "X added Y") are WhatsApp's own.
class WhatsAppChat {
  WhatsAppChat._(this.messages, this.systemLines, this._deletedByYou);

  /// Every message, in order, already cleaned (see [_clean]); empty texts were media, deleted messages or links.
  final List<WaMessage> messages;
  final int systemLines;
  // "You deleted this message" appears only for the person who exported the chat.
  final Map<String, int> _deletedByYou;

  static final _head = RegExp(
    r'^[\u200E\u200F\u202A-\u202E\u2066-\u2069]*\[?(\d{1,4}[./-]\d{1,2}[./-]\d{1,4}),?\s+(\d{1,2})[:.](\d{2})(?:[:.]\d{2})?'
    r'(?:[\s\u202F\u00A0]*([AaPp])\.?\s?[Mm]\.?)?\]?\s*(?:-\s+)?(.*)$',
  );
  static final _bidi = RegExp(r'[\u200E\u200F\u202A-\u202E\u2066-\u2069]');

  /// The export as text, or null when it does not look like a WhatsApp export.
  static WhatsAppChat? parse(String text) {
    if (text.startsWith('\uFEFF')) text = text.substring(1);
    final messages = <WaMessage>[];
    final deletedByYou = <String, int>{};
    var system = 0;
    WaMessage? open;
    final buffer = StringBuffer();

    void close() {
      final m = open;
      if (m == null) return;
      final raw = buffer.toString();
      if (_youDeleted.hasMatch(raw.trim())) deletedByYou[m.sender] = (deletedByYou[m.sender] ?? 0) + 1;
      messages.add(m._withText(_clean(raw)));
      open = null;
      buffer.clear();
    }

    for (final line in const LineSplitter().convert(text)) {
      final h = _head.firstMatch(line);
      final rest = h?.group(5) ?? '';
      final colon = rest.indexOf(': ');
      if (h != null && rest.isNotEmpty) {
        close();
        if (colon <= 0) {
          system++;
          continue;
        }
        var hour = int.parse(h.group(2)!) % 12;
        if (h.group(4) == null) hour = int.parse(h.group(2)!) % 24;
        if (h.group(4)?.toLowerCase() == 'p') hour += 12;
        open = WaMessage._(rest.substring(0, colon).replaceAll(_bidi, '').trim(), h.group(1)!, hour * 60 + int.parse(h.group(3)!));
        buffer.write(rest.substring(colon + 2));
      } else if (open != null) {
        buffer.write('\n$line');
      }
    }
    close();
    if (messages.isEmpty) return null;
    return WhatsAppChat._(messages, system, deletedByYou);
  }

  /// The people who wrote in the chat, most messages first.
  List<MapEntry<String, int>> get senders {
    final counts = <String, int>{};
    for (final m in messages) {
      counts[m.sender] = (counts[m.sender] ?? 0) + 1;
    }
    return counts.entries.toList()..sort((a, b) => b.value.compareTo(a.value));
  }

  /// Who exported the chat, when the export tells: the one whose deleted messages read "You deleted this message",
  /// or, in a chat of two, the one the file is not named after ("WhatsApp Chat with Harris.txt").
  String? guessOwner({String? fileName}) {
    if (_deletedByYou.isNotEmpty) return (_deletedByYou.entries.toList()..sort((a, b) => b.value.compareTo(a.value))).first.key;
    final names = senders.map((e) => e.key).toList();
    final other = RegExp(r'WhatsApp Chat (?:with|-) (.+?)(?:\.txt|\.zip)?$', caseSensitive: false).firstMatch(fileName ?? '')?.group(1)?.trim();
    if (names.length == 2 && other != null && names.contains(other)) return names.firstWhere((n) => n != other);
    return null;
  }

  /// The person's messages, as they would reply: the lines they sent in a row (within a few minutes, before the
  /// other person answered) become one message, the way a reply is written on WhatsApp.
  List<String> repliesOf(String owner) {
    final out = <String>[];
    final current = <String>[];
    WaMessage? last;
    void flush() {
      if (current.isNotEmpty) out.add(current.join('\n'));
      current.clear();
    }

    for (final m in messages) {
      if (m.sender != owner) {
        flush();
        last = null;
        continue;
      }
      if (!_usable(m)) continue;
      final prev = last;
      final sameMoment = prev != null && prev.day == m.day && (m.minute - prev.minute).abs() <= 10;
      if (!sameMoment || current.join('\n').length + m.text.length > maxReply) flush();
      current.add(m.text);
      last = m;
    }
    flush();
    return out;
  }

  /// What was left out of the person's own messages: media, deleted ones, links and long pasted texts.
  int skippedOf(String owner) => messages.where((m) => m.sender == owner && !_usable(m)).length;

  /// A reply's longest; a longer message is usually pasted text (notes, a forward), not how someone texts.
  static const maxReply = 1500;
  static bool _usable(WaMessage m) => m.text.isNotEmpty && m.text.length <= maxReply;

  /// The person's emojis, most used first.
  List<MapEntry<String, int>> emojisOf(String owner) {
    final counts = <String, int>{};
    for (final m in messages.where((m) => m.sender == owner)) {
      for (final e in emojiPattern.allMatches(m.text)) {
        counts[e[0]!] = (counts[e[0]!] ?? 0) + 1;
      }
    }
    return counts.entries.toList()..sort((a, b) => b.value.compareTo(a.value));
  }

  /// One emoji with its variation selector, skin tone or joined parts (👍🏽, ❤️, 👨‍👩‍👧); not digits or #.
  static final emojiPattern = RegExp(r'\p{Extended_Pictographic}(?:\u{FE0F}|\p{Emoji_Modifier}|\u{200D}\p{Extended_Pictographic}\u{FE0F}?)*', unicode: true);

  static final _youDeleted = RegExp(r'^You deleted this message\.?$');
  // WhatsApp's stand-ins for what is not in the text: media, deleted messages, calls, polls, files, locations.
  static final _placeholder = RegExp(
    r'^(<[^<>]*omitted>|(image|video|audio|sticker|GIF|document|Contact card) omitted|This message was deleted\.?|You deleted this message\.?|'
    r'null|Missed (voice|video|group voice|group video) call.*|Waiting for this message.*|<attached: [^>]+>|.+\.\w{2,5} \(file attached\)[\s\S]*|'
    r'POLL:[\s\S]*|location: \S+|Live location shared)$',
    caseSensitive: false,
  );
  static final _edited = RegExp(r'\s*<This message was edited>\s*$');
  static final _link = RegExp(r'(https?://|www\.)\S+', caseSensitive: false);
  static final _email = RegExp(r'[\w.+-]+@[\w-]+\.[\w.-]+');
  static final _phone = RegExp(r'\+?\d[\d \-]{8,}\d');

  /// The message without WhatsApp's markers, links, phone numbers and email addresses; '' when nothing of the
  /// person's own words is left.
  static String _clean(String raw) {
    var t = raw.replaceAll(_bidi, '').trim().replaceFirst(_edited, '').trim();
    if (_placeholder.hasMatch(t)) return '';
    t = t.replaceAll(_link, '').replaceAll(_email, '[email]').replaceAll(_phone, '[number]');
    return t.split('\n').map((l) => l.trimRight()).join('\n').trim();
  }
}

class WaMessage {
  WaMessage._(this.sender, this.day, this.minute, [this.text = '']);
  final String sender;

  /// The date as written in the export, and the minute of the day.
  final String day;
  final int minute;
  final String text;

  WaMessage _withText(String t) => WaMessage._(sender, day, minute, t);
}
