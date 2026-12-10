-- Module 7: the Health Score is recomputed as soon as something that feeds it happens, not only hourly, and each
-- saved score says why it was computed, so the owner can see what changed. The triggers only announce the event
-- (pg_notify, delivered when the transaction commits); Core recomputes. ALTAR reports new reviews through Core's API.
ALTER TABLE core.ai_health ADD COLUMN reason text CHECK (reason IS NULL OR length(reason) <= 200);

CREATE FUNCTION core.announce_health(ai uuid, why text) RETURNS void LANGUAGE sql AS $$
  SELECT pg_notify('alt_health', json_build_object('aiId', ai, 'reason', why)::text);
$$;

-- Reports and staff flags count against the score while they are not dismissed.
CREATE FUNCTION core.cases_health_event() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.subject_ai_id IS NULL OR NEW.kind NOT IN ('report', 'flag') THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'INSERT' THEN
    PERFORM core.announce_health(NEW.subject_ai_id, CASE NEW.kind WHEN 'report' THEN 'A report was filed' ELSE 'ALT flagged it' END);
  ELSIF (OLD.status = 'dismissed') IS DISTINCT FROM (NEW.status = 'dismissed') THEN
    PERFORM core.announce_health(NEW.subject_ai_id, CASE WHEN NEW.status = 'dismissed' THEN 'A report was dismissed' ELSE 'A dismissed report was reopened' END);
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER cases_health_event AFTER INSERT OR UPDATE OF status ON core.cases
  FOR EACH ROW EXECUTE FUNCTION core.cases_health_event();

CREATE FUNCTION core.interaction_health_event() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  PERFORM core.announce_health(NEW.ai_id, 'A reply was blocked');
  RETURN NEW;
END $$;
CREATE TRIGGER interaction_health_event AFTER INSERT ON core.interaction_log
  FOR EACH ROW WHEN (NEW.flagged) EXECUTE FUNCTION core.interaction_health_event();

CREATE FUNCTION core.version_health_event() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  PERFORM core.announce_health(NEW.id, 'A new version went live');
  RETURN NEW;
END $$;
CREATE TRIGGER version_health_event AFTER UPDATE OF current_version_id ON core.personal_ais
  FOR EACH ROW WHEN (OLD.current_version_id IS DISTINCT FROM NEW.current_version_id AND NEW.status IN ('verified', 'suspended'))
  EXECUTE FUNCTION core.version_health_event();
