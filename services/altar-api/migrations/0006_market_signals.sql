-- Module 7 FE-4 and Modules 11–12: what ALTAR ranks AIs by, kept by ALTAR and read by ALT Core through a view.

-- Page views, at most one per viewer per AI per hour (the viewer is a salted hash, never a person's id or address).
CREATE TABLE altar.ai_views (
  ai_id   uuid        NOT NULL REFERENCES core.personal_ais(id) ON DELETE CASCADE,
  viewer  char(64)    NOT NULL,
  hour    timestamptz NOT NULL,
  PRIMARY KEY (ai_id, viewer, hour)
);
CREATE INDEX ai_views_recent ON altar.ai_views (hour, ai_id);

-- Reminders before a rental or subscription ends are sent once.
ALTER TABLE altar.transactions ADD COLUMN reminded_at timestamptz;
CREATE INDEX transactions_expiring ON altar.transactions (expires_at) WHERE reminded_at IS NULL AND expires_at IS NOT NULL;

-- Per AI: listed now (by its owner), sales/rentals/subscriptions in the last 7 days, page views in the last 48 hours,
-- and its rating. ALT Core joins this with its own data (chats, health, minting date) to rank and badge AIs.
CREATE VIEW altar.ai_market AS
  SELECT a.id AS ai_id,
         (l.ai_id IS NOT NULL) AS listed,
         (SELECT count(*) FROM altar.transactions t WHERE t.ai_id = a.id AND t.occurred_at > now() - interval '7 days')::int AS trades_7d,
         (SELECT count(*) FROM altar.ai_views v WHERE v.ai_id = a.id AND v.hour > now() - interval '48 hours')::int AS views_48h,
         r.avg_rating,
         COALESCE(r.reviews, 0) AS reviews
    FROM core.personal_ais a
    LEFT JOIN altar.listings l ON l.ai_id = a.id AND l.seller_id = a.owner_id
    LEFT JOIN altar.ai_ratings r ON r.ai_id = a.id;
