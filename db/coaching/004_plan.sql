-- A runner's planned training: workouts copied from the library, rest days and notes.
create table coaching_planned (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null,
  coach_id text not null,
  athlete_id text not null,
  day date not null,
  kind text not null check (kind in ('workout', 'rest', 'note')),
  status text not null default 'draft' check (status in ('draft', 'published')),
  library_id uuid,
  name text not null default '',   -- a note's title
  notes text not null default '',  -- a note's text
  tags text[] not null default '{}',
  items jsonb,
  version int not null default 1,
  private boolean not null default false,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (coach_id, request_id),
  check ((kind = 'workout') = (items is not null)),
  check (not private or kind = 'note'),
  check (not (private and status = 'published'))
);

create unique index coaching_planned_one_rest on coaching_planned (coach_id, athlete_id, day) where kind = 'rest' and deleted_at is null;
create index coaching_planned_day on coaching_planned (athlete_id, day);
