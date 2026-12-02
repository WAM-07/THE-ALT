-- ALT Chat (owner's request 2026-12-02): a messenger inside ALTER, by username instead of phone number,
-- where people can tag their own AI, the other person's AI or the other person (like tagging an assistant
-- in a group chat). Temporary home for the feature until it moves to its final platform.
--
-- direct:    a conversation between two people (user_a < user_b).
-- assistant: a person's private "command window" with one of their own AIs; from there the AI can send
--            a message to someone on their behalf ("ask @soban for his update").
CREATE TABLE core.alt_chats (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind            text        NOT NULL CHECK (kind IN ('direct', 'assistant')),
  user_a          uuid        NOT NULL REFERENCES core.users(id),
  user_b          uuid        REFERENCES core.users(id),
  ai_id           uuid        REFERENCES core.personal_ais(id),
  created_at      timestamptz NOT NULL DEFAULT now(),
  last_message_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((kind = 'direct' AND user_b IS NOT NULL AND user_a < user_b AND ai_id IS NULL)
      OR (kind = 'assistant' AND user_b IS NULL AND ai_id IS NOT NULL))
);
CREATE UNIQUE INDEX alt_chats_direct_pair ON core.alt_chats (user_a, user_b) WHERE kind = 'direct';
CREATE UNIQUE INDEX alt_chats_assistant_pair ON core.alt_chats (user_a, ai_id) WHERE kind = 'assistant';
CREATE INDEX alt_chats_user_b ON core.alt_chats (user_b, last_message_at DESC);
CREATE INDEX alt_chats_user_a ON core.alt_chats (user_a, last_message_at DESC);

CREATE TABLE core.alt_chat_messages (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  chat_id        uuid        NOT NULL REFERENCES core.alt_chats(id) ON DELETE CASCADE,
  -- The person who wrote it, or the owner of the AI that wrote it (at the time).
  author_user_id uuid        NOT NULL REFERENCES core.users(id),
  -- Set when an AI wrote the message.
  author_ai_id   uuid        REFERENCES core.personal_ais(id),
  content        text        NOT NULL CHECK (length(content) BETWEEN 1 AND 4000),
  -- Who was tagged: [{ "kind": "user" | "ai", "id": uuid, "handle": text }].
  mentions       jsonb       NOT NULL DEFAULT '[]',
  -- person: typed by a person; tag: an AI answering a tag; relay: an AI sending a message for its owner;
  -- note: the AI telling its owner what it did (only in the assistant chat).
  origin         text        NOT NULL DEFAULT 'person' CHECK (origin IN ('person', 'tag', 'relay', 'note')),
  -- draft: written by an AI in permission mode; only its owner sees it until they send it.
  status         text        NOT NULL DEFAULT 'sent' CHECK (status IN ('sent', 'draft')),
  -- The message an AI answered (for tags), so a reply never triggers another one.
  reply_to       uuid        REFERENCES core.alt_chat_messages(id) ON DELETE SET NULL,
  created_at     timestamptz NOT NULL DEFAULT now(),
  sent_at        timestamptz,
  CHECK (origin = 'person' OR author_ai_id IS NOT NULL),
  CHECK (status = 'sent' OR author_ai_id IS NOT NULL)
);
CREATE INDEX alt_chat_messages_chat ON core.alt_chat_messages (chat_id, created_at);
CREATE INDEX alt_chat_messages_ai_day ON core.alt_chat_messages (author_ai_id, created_at) WHERE author_ai_id IS NOT NULL;

CREATE TABLE core.alt_chat_reads (
  chat_id      uuid        NOT NULL REFERENCES core.alt_chats(id) ON DELETE CASCADE,
  user_id      uuid        NOT NULL REFERENCES core.users(id),
  last_read_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (chat_id, user_id)
);

-- Each AI's chat mode, set by its owner: 'permission' (default: every message the AI writes in a chat is
-- a draft its owner sends or discards) or 'auto' (the AI sends and answers tags directly).
ALTER TABLE core.personal_ais ADD COLUMN chat_mode text NOT NULL DEFAULT 'permission' CHECK (chat_mode IN ('auto', 'permission'));
