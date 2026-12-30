// The conversation between a coach and a runner, in Postgres. A coach reaches it only
// through an active link, and that check is part of every statement. A runner can still
// read it after coaching ends, but nobody can write.

import type { Db } from "./library";
import { REACTIONS, type Comment, type Conversation, type Message, type Side, type Talk, type Unread } from "./talk.ts";

/** With coachId: the coach acting. Without: the runner. */
export type Who = { athleteId: string; coachId?: string };
const sideOf = (who: Who): Side => (who.coachId ? "coach" : "runner");
const PAGE = 50;

type Row = { id: string; seq: string | number; author: Side; day: string; time: string; text: string; run: string | null };
const COLUMNS = `m.id, m.seq, m.author, to_char(m.created_at at time zone 'Europe/Belgrade', 'YYYY-MM-DD') as day,
  to_char(m.created_at at time zone 'Europe/Belgrade', 'HH24:MI') as time, m.text,
  (select r.workout->>'name' from coaching_runs r where r.id = m.run_id) as run`;
const message = (r: Row): Message => ({
  id: r.id, seq: Number(r.seq), from: r.author, day: r.day, time: r.time, text: r.text, ...(r.run && { run: r.run }),
});

type Pair = { coachId: string; athleteId: string; open: boolean; coach: string };

/** The conversation this person may read: a coach's while they coach, a runner's with their coach or, after that, their last one. */
async function pairOf(db: Db, who: Who): Promise<Pair | null> {
  const { rows } = await db.query<{ coach_id: string; open: boolean; coach: string }>(
    `select coach_id, ended_at is null as open,
            coalesce((select c.name from coaching_coaches c where c.user_id = coach_id), '') as coach from coaching_links
      where athlete_id = $1 and not demo and ($2::text is null or (coach_id = $2 and ended_at is null))
      order by ended_at is null desc, ended_at desc limit 1`,
    [who.athleteId, who.coachId ?? null],
  );
  return rows[0] ? { coachId: rows[0].coach_id, athleteId: who.athleteId, open: rows[0].open, coach: rows[0].coach } : null;
}

/** The latest messages, oldest first, or the ones before `before`. */
export async function conversation(db: Db, who: Who, before: number | null = null): Promise<Conversation | null> {
  const p = await pairOf(db, who);
  if (!p) return null;
  const { rows } = await db.query<Row>(
    `select ${COLUMNS} from coaching_messages m
      where m.coach_id = $1 and m.athlete_id = $2 and ($3::bigint is null or m.seq < $3) order by m.seq desc limit ${PAGE + 1}`,
    [p.coachId, p.athleteId, before],
  );
  return { messages: rows.slice(0, PAGE).reverse().map(message), more: rows.length > PAGE, open: p.open, coach: p.coach };
}

/**
 * Marks everything up to `seq` as read, notes that the conversation is open in front of them,
 * and returns what came after `seq`.
 */
export async function readUpTo(db: Db, who: Who, seq: number): Promise<{ messages: Message[]; open: boolean } | null> {
  const p = await pairOf(db, who);
  if (!p) return null;
  await db.query(
    `insert into coaching_reads as d (coach_id, athlete_id, side, seq, seen_at)
     select $1, $2, $3, coalesce(max(m.seq), 0), now() from coaching_messages m where m.coach_id = $1 and m.athlete_id = $2 and m.seq <= $4
     on conflict (coach_id, athlete_id, side) do update set seq = greatest(d.seq, excluded.seq), seen_at = now(), mailed_at = null`,
    [p.coachId, p.athleteId, sideOf(who), seq],
  );
  const { rows } = await db.query<Row>(
    `select ${COLUMNS} from coaching_messages m where m.coach_id = $1 and m.athlete_id = $2 and m.seq > $3 order by m.seq limit 200`,
    [p.coachId, p.athleteId, seq],
  );
  return { messages: rows.map(message), open: p.open };
}

export type Sent = { message: Message; coachId: string; /** False when this message was already stored. */ fresh: boolean };

/**
 * Stores a message, with the run it is about if there is one. Null: no active coaching, a
 * demo runner, or a run this person doesn't see. The same id again returns the stored one.
 */
export async function sendMessage(db: Db, who: Who, m: { id: string; text: string; runId: string | null }): Promise<Sent | null> {
  const { rows } = await db.query<Row & { coach_id: string }>(
    `insert into coaching_messages as m (id, coach_id, athlete_id, author, text, run_id)
     select $3::uuid, l.coach_id, l.athlete_id, $4, $5, $6::uuid from coaching_links l
      where l.athlete_id = $1 and l.ended_at is null and not l.demo and ($2::text is null or l.coach_id = $2)
        and ($6::uuid is null or exists (select 1 from coaching_runs r where r.id = $6 and r.athlete_id = $1
              and ($2::text is null or r.day >= (l.started_at at time zone 'Europe/Belgrade')::date)))
     on conflict (id) do nothing
     returning ${COLUMNS}, m.coach_id`,
    [who.athleteId, who.coachId ?? null, m.id, sideOf(who), m.text, m.runId],
  );
  if (rows[0]) return { message: message(rows[0]), coachId: rows[0].coach_id, fresh: true };
  const p = await pairOf(db, who);
  if (!p?.open) return null;
  const { rows: old } = await db.query<Row>(
    `select ${COLUMNS} from coaching_messages m where m.id = $1 and m.coach_id = $2 and m.athlete_id = $3 and m.author = $4`,
    [m.id, p.coachId, p.athleteId, sideOf(who)],
  );
  return old[0] ? { message: message(old[0]), coachId: p.coachId, fresh: false } : null;
}

/** How many messages wait for this person, as a runner and as a coach. */
export async function unread(db: Db, personId: string): Promise<Unread> {
  const { rows } = await db.query<{ coach_id: string; athlete_id: string; n: number }>(
    `select m.coach_id, m.athlete_id, count(*)::int as n
       from coaching_messages m
       join coaching_links l on l.coach_id = m.coach_id and l.athlete_id = m.athlete_id and l.ended_at is null
       left join coaching_reads d on d.coach_id = m.coach_id and d.athlete_id = m.athlete_id
        and d.side = case when m.author = 'coach' then 'runner' else 'coach' end
      where ((m.author = 'coach' and m.athlete_id = $1) or (m.author = 'runner' and m.coach_id = $1)) and m.seq > coalesce(d.seq, 0)
      group by 1, 2`,
    [personId],
  );
  const own = rows.find((r) => r.athlete_id === personId);
  return { mine: own?.n ?? 0, runners: Object.fromEntries(rows.filter((r) => r !== own).map((r) => [r.athlete_id, r.n])) };
}

/** Comments and reactions on runs this person was already given. */
export async function runTalk(db: Db, who: Who, runIds: string[]): Promise<Talk> {
  if (!runIds.length) return {};
  const me = who.coachId ?? who.athleteId;
  const [{ rows: comments }, { rows: reactions }] = await Promise.all([
    db.query<{ run_id: string; id: string; author: Side; text: string; name: string }>(
      `select m.run_id, m.id, m.author, m.text,
              coalesce(case when m.author = 'coach' then (select c.name from coaching_coaches c where c.user_id = m.coach_id)
                            else (select p.name from coaching_profiles p where p.athlete_id = m.athlete_id) end, '') as name
         from coaching_messages m where m.run_id = any($1::uuid[]) and ($2::text is null or m.coach_id = $2) order by m.seq`,
      [runIds, who.coachId ?? null],
    ),
    // A coach sees their own and the runner's, not a former coach's.
    db.query<{ run_id: string; reaction: string; n: number; mine: boolean }>(
      `select x.run_id, x.reaction, count(*)::int as n, bool_or(x.person_id = $2) as mine
         from coaching_reactions x join coaching_runs r on r.id = x.run_id
        where x.run_id = any($1::uuid[]) and ($3::text is null or x.person_id in ($3, r.athlete_id)) group by 1, 2`,
      [runIds, me, who.coachId ?? null],
    ),
  ]);
  const talk: Talk = {};
  const of = (id: string) => (talk[id] ??= { comments: [], counts: {}, mine: [] });
  for (const c of comments) of(c.run_id).comments.push({ id: c.id, from: c.author, name: c.name, text: c.text } satisfies Comment);
  for (const r of reactions) {
    of(r.run_id).counts[r.reaction] = r.n;
    if (r.mine) of(r.run_id).mine.push(r.reaction);
  }
  return talk;
}

/** Adds or takes back a reaction: a runner's to their own run, or a coach's to a run they see. */
export async function react(db: Db, personId: string, runId: string, reaction: string, on: boolean): Promise<boolean> {
  if (!REACTIONS.includes(reaction)) return false;
  const { rows } = await db.query<{ ok: boolean }>(
    `select exists (select 1 from coaching_runs r where r.id = $1 and (r.athlete_id = $2 or exists (
        select 1 from coaching_links l where l.athlete_id = r.athlete_id and l.coach_id = $2 and l.ended_at is null
           and r.day >= (l.started_at at time zone 'Europe/Belgrade')::date))) as ok`,
    [runId, personId],
  );
  if (!rows[0].ok) return false;
  await db.query(
    on ? "insert into coaching_reactions (run_id, person_id, reaction) values ($1, $2, $3) on conflict do nothing"
      : "delete from coaching_reactions where run_id = $1 and person_id = $2 and reaction = $3",
    [runId, personId, reaction],
  );
  return true;
}

export const wantsMail = async (db: Db, personId: string): Promise<boolean> =>
  !(await db.query("select 1 from coaching_mail_off where person_id = $1", [personId])).rows.length;

export async function setMail(db: Db, personId: string, on: boolean): Promise<void> {
  await db.query(on ? "delete from coaching_mail_off where person_id = $1" : "insert into coaching_mail_off values ($1) on conflict do nothing", [personId]);
}

/**
 * Whether to email the other side about a new message, and marks it as done. Yes once until
 * they read, unless they turned it off or had the conversation open in the last 2 minutes.
 */
export async function claimMail(db: Db, coachId: string, athleteId: string, to: Side): Promise<boolean> {
  const { rows } = await db.query(
    `insert into coaching_reads as d (coach_id, athlete_id, side, mailed_at)
     select $1, $2, $3, now() where not exists (select 1 from coaching_mail_off where person_id = $4)
     on conflict (coach_id, athlete_id, side) do update set mailed_at = now()
       where d.mailed_at is null and (d.seen_at is null or d.seen_at < now() - interval '2 minutes')
     returning 1`,
    [coachId, athleteId, to, to === "coach" ? coachId : athleteId],
  );
  return rows.length > 0;
}

/** The email didn't go out, so the next message may try again. */
export async function releaseMail(db: Db, coachId: string, athleteId: string, to: Side): Promise<void> {
  await db.query("update coaching_reads set mailed_at = null where coach_id = $1 and athlete_id = $2 and side = $3", [coachId, athleteId, to]);
}
