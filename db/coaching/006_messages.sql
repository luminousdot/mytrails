-- What a coach and a runner write to each other, and reactions to finished runs.
create table coaching_messages (
  id uuid primary key,             -- made by the sender's browser, so sending twice stores one
  seq bigint generated always as identity unique,
  coach_id text not null,
  athlete_id text not null,
  author text not null check (author in ('coach', 'runner')),
  text text not null check (char_length(text) between 1 and 2000),
  -- The run it is about. The message stays when the runner removes the report.
  run_id uuid references coaching_runs (id) on delete set null,
  created_at timestamptz not null default now()
);

create index coaching_messages_pair on coaching_messages (coach_id, athlete_id, seq);
create index coaching_messages_run on coaching_messages (run_id) where run_id is not null;

-- How far each side of a conversation has read.
create table coaching_reads (
  coach_id text not null,
  athlete_id text not null,
  side text not null check (side in ('coach', 'runner')),
  seq bigint not null default 0,
  seen_at timestamptz,             -- when it was last open in front of them
  mailed_at timestamptz,           -- set by an email, cleared by reading
  primary key (coach_id, athlete_id, side)
);

create table coaching_reactions (
  run_id uuid not null references coaching_runs (id) on delete cascade,
  person_id text not null,
  reaction text not null check (reaction in ('👍', '👏', '💪', '🔥', '❤️')),
  created_at timestamptz not null default now(),
  primary key (run_id, person_id, reaction)
);

-- People who don't want an email about new messages.
create table coaching_mail_off (person_id text primary key);
