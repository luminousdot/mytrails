-- Coaches, their workout library and the daily count of typed workouts.
create table coaching_coaches (
  user_id text primary key,
  status text not null default 'active' check (status in ('active', 'ended')),
  created_at timestamptz not null default now()
);

create table coaching_workouts (
  id uuid primary key default gen_random_uuid(),
  coach_id text not null,
  request_id uuid not null,
  name text not null,
  notes text not null default '',
  tags text[] not null default '{}',
  items jsonb not null,
  version int not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  last_used_at timestamptz,
  deleted_at timestamptz,
  unique (coach_id, request_id)
);

create index coaching_workouts_newest on coaching_workouts (coach_id, created_at desc);

create table coaching_typing_use (
  coach_id text not null,
  day date not null,
  count int not null,
  primary key (coach_id, day)
);
