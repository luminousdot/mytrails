-- Runs read from a watch's file: when it started, and its laps. Never the track.
alter table coaching_runs
  add column started_at timestamptz,   -- null when the runner typed the figures
  add column laps jsonb;               -- [{seconds, km, climb, heart}], null with one lap or none

create unique index coaching_runs_start on coaching_runs (athlete_id, started_at);
