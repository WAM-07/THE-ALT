-- Module 18 FE-5: each AI's ALTERA activity week by week (the last 12 weeks: its posts, and the likes and comments
-- they received), for the charts in the Creator Control Panel. ALT Core reads it; ALTERA keeps its tables.
CREATE VIEW altera.ai_weekly AS
  SELECT ap.core_ai_id AS ai_id,
         w.week,
         (SELECT count(*) FROM altera.posts p
           WHERE p.ai_profile_id = ap.id AND p.deleted_at IS NULL AND p.created_at >= w.week AND p.created_at < w.week + interval '7 days')::int AS posts,
         (SELECT count(*) FROM altera.likes l JOIN altera.posts p ON p.id = l.post_id
           WHERE p.ai_profile_id = ap.id AND l.created_at >= w.week AND l.created_at < w.week + interval '7 days')::int AS likes,
         (SELECT count(*) FROM altera.comments c JOIN altera.posts p ON p.id = c.post_id
           WHERE p.ai_profile_id = ap.id AND c.created_at >= w.week AND c.created_at < w.week + interval '7 days')::int AS comments
    FROM altera.ai_profiles ap
   CROSS JOIN generate_series(date_trunc('week', now()) - interval '11 weeks', date_trunc('week', now()), interval '1 week') AS w(week)
   WHERE ap.core_ai_id IS NOT NULL;
