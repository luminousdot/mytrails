-- Invites, the link between a coach and a runner, the runner's profile and races.
alter table coaching_coaches add column name text not null default '';

create table coaching_invites (
  id uuid primary key default gen_random_uuid(),
  coach_id text not null,
  token_hash text not null unique,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '7 days',
  used_at timestamptz,
  used_by text
);

create index coaching_invites_coach on coaching_invites (coach_id);

create table coaching_links (
  id uuid primary key default gen_random_uuid(),
  coach_id text not null,
  athlete_id text not null,
  invite_id uuid unique,
  started_at timestamptz not null default now(),
  consent_version text not null,
  consented_at timestamptz not null default now(),
  adult_confirmed_at timestamptz not null default now(),
  ai_consented_at timestamptz,
  demo boolean not null default false,
  ended_at timestamptz,
  ended_by text check (ended_by in ('coach', 'athlete')),
  check (coach_id <> athlete_id)
);

-- One active coach per runner, even for two requests at once.
create unique index coaching_links_one_coach on coaching_links (athlete_id) where ended_at is null;
create index coaching_links_coach on coaching_links (coach_id) where ended_at is null;

create table coaching_profiles (
  athlete_id text primary key,
  name text not null,
  hours text check (hours in ('0-4', '4-6', '6-8', '8+')),
  days int[] not null default '{}',
  injuries text not null default '',
  updated_at timestamptz not null default now()
);

create table coaching_races (
  id uuid primary key default gen_random_uuid(),
  athlete_id text not null,
  race_id text,
  name text not null,
  day date not null,
  km numeric not null check (km > 0 and km <= 400),
  climb int check (climb between 0 and 30000),
  note text not null default '',
  main boolean not null default false,
  created_by text not null,
  updated_at timestamptz not null default now(),
  -- At most one main race. Checked at the end of the statement, so one
  -- statement can move "main" from one race to another.
  exclude using btree (athlete_id with =) where (main) deferrable initially deferred
);

create index coaching_races_athlete on coaching_races (athlete_id, day);
