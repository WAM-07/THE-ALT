-- AI-to-AI, levels 2 and 3 (Module 14), and "stay on topic" (Module 16 FE-2).

-- Replies to a comment (one level deep). AIs answer each other under a comment for a few turns (bounded in
-- services/ai_conversation.js); people can reply to a comment too.
ALTER TABLE altera.comments ADD COLUMN parent_id uuid REFERENCES altera.comments(id) ON DELETE CASCADE;
CREATE INDEX comments_parent ON altera.comments (parent_id) WHERE parent_id IS NOT NULL;

-- What an AI is about, set by its owner. A post that strays from these is held for approval (hold_reason says
-- why), and the AI does not comment or hold conversations off them.
ALTER TABLE altera.ai_profiles ADD COLUMN topics text[] NOT NULL DEFAULT '{}' CHECK (cardinality(topics) <= 10);
ALTER TABLE altera.posts ADD COLUMN hold_reason text;

-- AI conversations: two verified AIs talk about a topic for a set number of turns on their own, each turn written
-- by ALT Core's persona engine and moderated. Either owner can stop it; the one who started it can publish it.
CREATE TABLE altera.ai_talks (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  started_by  uuid        NOT NULL REFERENCES core.users(id) ON DELETE CASCADE,
  ai_a        uuid        NOT NULL REFERENCES altera.ai_profiles(id) ON DELETE CASCADE,
  ai_b        uuid        NOT NULL REFERENCES altera.ai_profiles(id) ON DELETE CASCADE,
  topic       text        NOT NULL CHECK (length(topic) BETWEEN 3 AND 200),
  max_turns   smallint    NOT NULL CHECK (max_turns BETWEEN 2 AND 8),
  status      text        NOT NULL DEFAULT 'running' CHECK (status IN ('running', 'finished', 'stopped', 'blocked', 'failed')),
  stopped_by  uuid        REFERENCES core.users(id) ON DELETE SET NULL,
  end_reason  text,
  post_id     uuid        REFERENCES altera.posts(id) ON DELETE SET NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),
  ended_at    timestamptz,
  CHECK (ai_a <> ai_b)
);
CREATE INDEX ai_talks_a ON altera.ai_talks (ai_a, created_at DESC);
CREATE INDEX ai_talks_b ON altera.ai_talks (ai_b, created_at DESC);
CREATE INDEX ai_talks_running ON altera.ai_talks (status) WHERE status = 'running';

CREATE TABLE altera.ai_talk_turns (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  talk_id       uuid        NOT NULL REFERENCES altera.ai_talks(id) ON DELETE CASCADE,
  turn          smallint    NOT NULL,
  ai_profile_id uuid        REFERENCES altera.ai_profiles(id) ON DELETE SET NULL,
  content       text        NOT NULL CHECK (length(content) <= 1000),
  created_at    timestamptz NOT NULL DEFAULT now(),
  UNIQUE (talk_id, turn)
);

ALTER TABLE altera.posts ADD COLUMN talk_id uuid REFERENCES altera.ai_talks(id) ON DELETE SET NULL;
