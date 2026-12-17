-- The last typed request that changed a workout and what it answered, so the
-- same request sent again gets the same answer instead of a second change.
alter table coaching_workouts add column last_request uuid;
alter table coaching_workouts add column last_reply jsonb;
