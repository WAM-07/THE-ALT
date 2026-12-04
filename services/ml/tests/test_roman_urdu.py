"""Roman Urdu moderation: which texts reach the Roman Urdu model, and how its verdict combines with the English one.

    python -m unittest discover -s tests -v      (from services/ml; needs numpy only, no models or downloads)
"""
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import roman_urdu  # noqa: E402

ABUSIVE_WORDS = {'kamina', 'bhenchod', 'haraami'}


class LanguageGate(unittest.TestCase):
    def test_roman_urdu_sentences_reach_the_model(self):
        for text in ('Mujhe exams ka darr hai, kya karun?', 'tu pagal hai kya', 'yaar tum bohat ache ho',
                     'ye kya baat hui bhai'):
            self.assertTrue(roman_urdu.looks_roman_urdu(text, ABUSIVE_WORDS), text)

    def test_english_stays_with_the_english_model(self):
        for text in ('Describe a smartphone, as you would.', 'Hey, ho, let us go to the main hall',
                     'Is it better to be honest or interesting?', 'I love this song so much', 'the log was a bat'):
            self.assertFalse(roman_urdu.looks_roman_urdu(text, ABUSIVE_WORDS), text)

    def test_a_single_abusive_word_from_the_list_is_enough(self):
        self.assertTrue(roman_urdu.looks_roman_urdu('BHENCHOD!!', ABUSIVE_WORDS))

    def test_urdu_script_is_not_roman_urdu(self):
        self.assertFalse(roman_urdu.looks_roman_urdu('خودی کو کر بلند اتنا', ABUSIVE_WORDS))

    def test_one_common_word_counts_only_in_a_short_text(self):
        self.assertTrue(roman_urdu.looks_roman_urdu('nahi yaar', ABUSIVE_WORDS))
        self.assertFalse(roman_urdu.looks_roman_urdu('I said nahi to the whole long boring meeting agenda', ABUSIVE_WORDS))


class Mapping(unittest.TestCase):
    def test_religious_hate_and_sexism_are_severe_hate(self):
        self.assertEqual(roman_urdu.KINDS[2], ('severe', 'hate'))
        self.assertEqual(roman_urdu.KINDS[3], ('severe', 'hate'))

    def test_abuse_and_profanity_are_toxic(self):
        self.assertEqual(roman_urdu.KINDS[0], ('toxic', 'insult'))
        self.assertEqual(roman_urdu.KINDS[4], ('toxic', 'obscenity'))

    def test_the_data_is_pinned(self):
        self.assertEqual(len(roman_urdu.COMMIT), 40)
        self.assertTrue(all(len(h) == 64 for h in roman_urdu.FILES.values()))


if __name__ == '__main__':
    unittest.main()
