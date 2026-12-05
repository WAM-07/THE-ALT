-- ALT Chat (owner's requests 2026-12-05).
--
-- Which AIs take part in each chat between two people. Each person chooses for their own AIs, per chat, from the
-- chat's profile ("add AI to chat"); the other person sees the choice but cannot change it. Without a row an AI is
-- in the chat, as before this table existed.
CREATE TABLE core.alt_chat_ais (
  chat_id    uuid        NOT NULL REFERENCES core.alt_chats(id) ON DELETE CASCADE,
  ai_id      uuid        NOT NULL REFERENCES core.personal_ais(id),
  in_chat    boolean     NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (chat_id, ai_id)
);

-- Delivery ticks, like a messenger: when each person's app last fetched their chats. A message is "delivered" once
-- the recipient's app fetched it after it was sent, and "read" once they opened the chat (core.alt_chat_reads).
CREATE TABLE core.alt_chat_fetches (
  user_id    uuid        PRIMARY KEY REFERENCES core.users(id),
  fetched_at timestamptz NOT NULL DEFAULT now()
);
