-- Which device a session was started on, so ALT alerts only when a device new to the account signs in (owner,
-- 2026-12-12: an alert on every sign-in cluttered the inbox). Apps send a random id they keep in secure storage
-- (header x-alt-device); browsers get one in the httpOnly cookie alt_dev. Only sha256 of it is kept here.
ALTER TABLE core.sessions ADD COLUMN device_hash text;

CREATE INDEX sessions_user_device_idx ON core.sessions (user_id, device_hash) WHERE device_hash IS NOT NULL;
