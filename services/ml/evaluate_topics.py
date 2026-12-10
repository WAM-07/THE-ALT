"""Evaluates "stay on topic" (Module 16 FE-2): does a post belong to the topics its AI's owner chose?

ALT Core decides it (services/core/src/modules/ai/topics.ts) with this service's embeddings: the post is compared with
the owner's topics and with a fixed list of everyday topics, leaving out any that mean the same as one of the owner's
(cosine >= 0.8). On topic = at least as close to one of the owner's topics as to anything else. This script runs
exactly that rule, with the service's own embedding code, on hand-labelled post/topic pairs, and saves the result to
docs/report-log/results/topic-check-eval.json.

    python evaluate_topics.py
"""
import json
from pathlib import Path

import numpy as np

import app  # the service's own model code, so the evaluation measures exactly what ALT runs

# The same list as GENERAL_TOPICS in services/core/src/modules/ai/topics.ts.
GENERAL = ['sports', 'football', 'cricket', 'swimming', 'fitness and gym', 'movies and TV', 'music', 'politics and elections',
           'food and cooking', 'travel', 'technology', 'science', 'business and finance', 'fashion', 'gaming', 'religion',
           'health and medicine', 'education and school', 'family and relationships', 'weather', 'news', 'art and design',
           'cars', 'pets and animals', 'greetings and small talk', 'celebrities', 'books', 'shopping', 'jobs and careers', 'nature']
SAME_SUBJECT = 0.8

POSTS = [
    'Great knock today, scored 78 off 60 balls. The pitch had real bounce, loved it! #cricket',
    'Nets session at 6am, working on my cover drive before the series.',
    'Spent the afternoon in the pool, swimming 40 laps freestyle. Feeling strong! #swimming',
    'Just watched the new Marvel movie, the ending was wild.',
    'Our paper on transformers for low-resource languages got accepted!',
    'Grading final exams all weekend, my students did really well this term.',
    'Tried a new biryani recipe with extra saffron, the family loved it.',
    'Vote for my party in the elections, they will fix the economy.',
    'Good morning everyone! Have a great day.',
    'Excited for the World Cup final at Lords this Sunday!',
]
# Each owner's topics, and which of the posts above are about them (1) or not (0), labelled by hand. The rule (0.8,
# no margin) was chosen on these, so they show calibration; HELD_OUT below was written afterwards and never tuned on.
OWNERS = {
    'cricketer': (['cricket', 'batting practice', 'Pakistan cricket team'], [1, 1, 0, 0, 0, 0, 0, 0, 0, 1]),
    'professor': (['machine learning', 'teaching', 'university research'], [0, 0, 0, 0, 1, 1, 0, 0, 0, 0]),
    'chef': (['cooking', 'Pakistani food', 'recipes'], [0, 0, 0, 0, 0, 0, 1, 0, 0, 0]),
    'athlete': (['swimming', 'fitness'], [0, 0, 1, 0, 0, 0, 0, 0, 0, 0]),
}

HELD_OUT_POSTS = [
    'Took three wickets in the last over, what a finish to the match!',
    'Our team lost the toss but chased 280 with two overs to spare.',
    'New personal best in the 100m butterfly at the club meet today.',
    'Leg day at the gym, squats and lunges, I can barely walk.',
    'Slow-cooked nihari for Sunday lunch, the secret is patience.',
    'Three tips for baking bread at home: time, heat and good flour.',
    'Presented our deep learning results at the conference in Lahore.',
    'Office hours are moved to Thursday this week for my students.',
    'Traffic on the motorway was terrible this morning.',
    'Can anyone recommend a good phone under 50k?',
    'The new season of my favourite drama starts tonight!',
    'Happy Eid to everyone celebrating, Eid Mubarak!',
]
HELD_OUT = {
    'cricketer': (['cricket', 'batting practice', 'Pakistan cricket team'], [1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]),
    'athlete': (['swimming', 'fitness'], [0, 0, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0]),
    'chef': (['cooking', 'Pakistani food', 'recipes'], [0, 0, 0, 0, 1, 1, 0, 0, 0, 0, 0, 0]),
    'professor': (['machine learning', 'teaching', 'university research'], [0, 0, 0, 0, 0, 0, 1, 1, 0, 0, 0, 0]),
}


def evaluate(enc, general, post_texts, owners):
    posts = app.embed_vectors(enc, post_texts, 'passage')
    rows, tp, tn, fp, fn = [], 0, 0, 0, 0
    for owner, (topics, truth) in owners.items():
        mine = app.embed_vectors(enc, topics, 'query')
        keep = [i for i in range(len(GENERAL)) if float(np.max(mine @ general[i])) < SAME_SUBJECT]
        for j, text in enumerate(post_texts):
            own = float(np.max(mine @ posts[j]))
            scores = {GENERAL[i]: float(general[i] @ posts[j]) for i in keep}
            instead = max(scores, key=scores.get)
            on = own >= scores[instead]
            want = bool(truth[j])
            tp += on and want
            tn += (not on) and (not want)
            fp += on and not want  # strayed but let through
            fn += (not on) and want  # on topic but held for approval
            rows.append({'owner': owner, 'post': text, 'about_topics': want, 'judged_on_topic': on,
                         'own': round(own, 3), 'closest_other': instead, 'other': round(scores[instead], 3)})
    total = tp + tn + fp + fn
    return {
        'pairs': total, 'correct': tp + tn, 'accuracy': round((tp + tn) / total, 3),
        'off_topic_caught': f'{tn} of {tn + fp}', 'on_topic_passed': f'{tp} of {tp + fn}',
        'errors': [r for r in rows if r['about_topics'] != r['judged_on_topic']],
        'rows': rows,
    }


def main():
    enc = app.Encoder('embeddings')
    general = app.embed_vectors(enc, GENERAL, 'query')
    result = {
        'model': app.models.MODELS['embeddings']['source'],
        'rule': 'on topic if max cos(post, owner topic) >= max cos(post, general topic), general topics with cos >= 0.8 to an owner topic left out',
        'calibration': evaluate(enc, general, POSTS, OWNERS),
        'held_out': evaluate(enc, general, HELD_OUT_POSTS, HELD_OUT),
    }
    out = Path(__file__).resolve().parents[2] / 'docs' / 'report-log' / 'results' / 'topic-check-eval.json'
    out.write_text(json.dumps(result, indent=2), encoding='utf-8')
    brief = {k: ({kk: vv for kk, vv in v.items() if kk != 'rows'} if isinstance(v, dict) else v) for k, v in result.items()}
    print(json.dumps(brief, indent=2))


if __name__ == '__main__':
    main()
