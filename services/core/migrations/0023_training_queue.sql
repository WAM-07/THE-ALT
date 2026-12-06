-- The training queue in the ALT Command Centre (owner's request, 2026-12-06): every training is allowed by
-- default, and staff can pause one, move it up or down the queue, or cancel it, seeing how long each will take.

ALTER TABLE core.training_jobs
  -- Place in the queue: lower goes first. Starts as the time it was asked for (first come, first served);
  -- staff move a training by giving it a place between others.
  ADD COLUMN queue_order   double precision,
  -- Paused by staff: a waiting training is skipped; a running one stops at its next checkpoint and waits here.
  ADD COLUMN paused_at     timestamptz,
  ADD COLUMN paused_by     uuid REFERENCES core.users(id),
  -- How many times a trainer took it: a training whose trainer keeps stopping is given up, not retried forever.
  ADD COLUMN claims        integer NOT NULL DEFAULT 0,
  -- Examples the trainer will make from its data (estimated when it starts), for the expected time.
  ADD COLUMN est_examples  integer;

UPDATE core.training_jobs SET queue_order = extract(epoch FROM created_at);
ALTER TABLE core.training_jobs ALTER COLUMN queue_order SET DEFAULT extract(epoch FROM now());
ALTER TABLE core.training_jobs ALTER COLUMN queue_order SET NOT NULL;

CREATE INDEX training_jobs_order ON core.training_jobs (queue_order) WHERE status IN ('queued', 'running') AND mode = 'cloud';
