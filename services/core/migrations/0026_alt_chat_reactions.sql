-- Reactions in ALT Chat (owner, 2026-12-12: hold a message for Copy, Report and reactions, like Instagram's chats).
-- One reaction per person per message; choosing another replaces it.
CREATE TABLE core.alt_chat_reactions (
  message_id uuid        NOT NULL REFERENCES core.alt_chat_messages(id) ON DELETE CASCADE,
  user_id    uuid        NOT NULL REFERENCES core.users(id) ON DELETE CASCADE,
  emoji      text        NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (message_id, user_id)
);
