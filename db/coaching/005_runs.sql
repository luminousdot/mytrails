-- What a runner did: reported by hand for now, later also from a watch's file.
create table coaching_runs (
  id uuid primary key default gen_random_uuid(),
  athlete_id text not null,
  planned_id uuid unique,          -- null for a run nobody planned
  day date not null,
  workout jsonb not null,          -- the workout as it was when reported
  outcome text not null check (outcome in ('done', 'partly', 'missed')),
  -- Null means the runner didn't say.
  effort int check (effort between 1 and 10),
  feeling int check (feeling between 1 and 5),
  pain text,                       -- '' is "no pain"
  seconds int check (seconds > 0),
  km numeric check (km > 0),
  climb int check (climb >= 0),
  heart int check (heart > 0),
  carbs int check (carbs between 0 and 200),  -- grams an hour
  stomach boolean,
  note text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (outcome = 'missed' or effort is not null)
);

create index coaching_runs_athlete on coaching_runs (athlete_id, day);
