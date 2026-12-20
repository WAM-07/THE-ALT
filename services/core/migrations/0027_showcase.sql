-- The project's public showcase (owner, 2026-12-20): the page recruiters reach from the banner's QR codes.
-- Each item is something the team shows: a member's CV, the project video, the poster, the shared folder, a
-- document or a link. Only admins change them, from the ALT Command Centre; anyone can read the published ones.
-- `slug` is the item's address (/project/<slug>), printed as a QR code, so a file can be replaced without
-- reprinting the banner.
CREATE TABLE core.showcase_items (
  id          uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  slug        citext      NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' AND length(slug) <= 40),
  kind        text        NOT NULL CHECK (kind IN ('cv', 'video', 'poster', 'folder', 'document', 'link')),
  title       text        NOT NULL,
  subtitle    text        NOT NULL DEFAULT '',
  description text        NOT NULL DEFAULT '',
  url         text,
  links       jsonb       NOT NULL DEFAULT '[]',
  file_name   text,
  file_type   text,
  file_size   bigint,
  file_label  text,
  cover_name  text,
  position    int         NOT NULL DEFAULT 0,
  published   boolean     NOT NULL DEFAULT true,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  updated_by  uuid        REFERENCES core.users(id) ON DELETE SET NULL
);

CREATE INDEX showcase_items_order ON core.showcase_items (position, created_at);
