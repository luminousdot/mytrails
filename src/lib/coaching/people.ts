// Invites, the link between a coach and a runner, profiles and races, in
// Postgres. A coach reaches a runner only through an active link, and that
// check is part of every statement, so access ends the moment coaching ends.

import { createHash, randomBytes, randomUUID } from "node:crypto";
import type { Db } from "./library";
import type { Profile } from "./person";
import type { Race, RaceInput } from "./days";

const iso = (d: Date | string) => new Date(d).toISOString();

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/** A new invite token. Only its hash is stored. */
export function newToken(): { token: string; hash: string } {
  const token = randomBytes(32).toString("base64url");
  return { token, hash: hashToken(token) };
}

export async function createInvite(db: Db, coachId: string, hash: string): Promise<{ id: string; expiresAt: string }> {
  const { rows } = await db.query<{ id: string; expires_at: Date | string }>(
    "insert into coaching_invites (coach_id, token_hash) values ($1, $2) returning id, expires_at",
    [coachId, hash],
  );
  return { id: rows[0].id, expiresAt: iso(rows[0].expires_at) };
}

/** Cancels an invite nobody has used yet. */
export async function cancelInvite(db: Db, coachId: string, id: string): Promise<boolean> {
  const { rows } = await db.query(
    "delete from coaching_invites where id = $1 and coach_id = $2 and used_at is null returning 1",
    [id, coachId],
  );
  return rows.length > 0;
}

export type InviteView = { kind: "open" | "own"; coachName: string } | { kind: "mine" } | { kind: "gone" };

type InviteRow = { coach_id: string; name: string; active: boolean; expired: boolean; used_by: string | null; linked: boolean };

async function findInvite(db: Db, hash: string): Promise<InviteRow | null> {
  const { rows } = await db.query<InviteRow>(
    `select i.coach_id, c.name, c.status = 'active' as active, i.expires_at <= now() as expired, i.used_by,
            exists (select 1 from coaching_links l where l.invite_id = i.id and l.ended_at is null) as linked
       from coaching_invites i join coaching_coaches c on c.user_id = i.coach_id
      where i.token_hash = $1`,
    [hash],
  );
  return rows[0] ?? null;
}

function classify(i: InviteRow | null, userId: string | null): InviteView {
  if (!i || !i.active) return { kind: "gone" };
  if (userId && i.coach_id === userId) return { kind: "own", coachName: i.name };
  if (i.used_by) return i.used_by === userId && i.linked ? { kind: "mine" } : { kind: "gone" };
  if (i.expired) return { kind: "gone" };
  return { kind: "open", coachName: i.name };
}

/** What an invite link shows to whoever opened it. Looking never uses it up. */
export async function viewInvite(db: Db, hash: string, userId: string | null): Promise<InviteView> {
  return classify(await findInvite(db, hash), userId);
}

/**
 * Joins a runner to the coach who sent the invite, in one statement: marks the
 * invite used, then adds the link, the profile and the race. If the runner
 * already has a coach, the unique index rejects all of it and the invite stays
 * unused.
 */
export async function acceptInvite(
  db: Db,
  a: { hash: string; athleteId: string; consent: string; profile: Profile; race: RaceInput | null; ai: boolean },
): Promise<"joined" | "gone" | "own" | "has-coach"> {
  const before = classify(await findInvite(db, a.hash), a.athleteId);
  if (before.kind === "mine") return "joined";
  if (before.kind !== "open") return before.kind === "own" ? "own" : "gone";
  const r = a.race;
  try {
    const { rows } = await db.query(
      `with used as (
         update coaching_invites i set used_at = now(), used_by = $2
           from coaching_coaches c
          where i.token_hash = $1 and i.used_at is null and i.expires_at > now()
            and c.user_id = i.coach_id and c.status = 'active' and i.coach_id <> $2
         returning i.id, i.coach_id
       ), link as (
         insert into coaching_links (coach_id, athlete_id, invite_id, consent_version, ai_consented_at)
         select coach_id, $2, id, $3, case when $4::boolean then now() end from used
         returning athlete_id
       ), profile as (
         insert into coaching_profiles (athlete_id, name, hours, days, injuries)
         select athlete_id, $5, $6, $7, $8 from link
         on conflict (athlete_id) do update
           set name = excluded.name, hours = excluded.hours, days = excluded.days, injuries = excluded.injuries, updated_at = now()
         returning athlete_id
       ), unmain as (
         update coaching_races set main = false, updated_at = now()
          where athlete_id = $2 and main and $9::text is not null and exists (select 1 from link)
       ), race as (
         insert into coaching_races (athlete_id, race_id, name, day, km, climb, note, main, created_by)
         select athlete_id, $10, $9, $11::date, $12, $13, $14, true, athlete_id from link where $9::text is not null
       )
       select athlete_id from profile`,
      [a.hash, a.athleteId, a.consent, a.ai, a.profile.name, a.profile.hours, a.profile.days, a.profile.injuries,
        r?.name ?? null, r?.raceId ?? null, r?.day ?? null, r?.km ?? null, r?.climb ?? null, r?.note ?? ""],
    );
    if (rows.length) return "joined";
  } catch (e) {
    if ((e as { code?: string }).code === "23505") return "has-coach";
    throw e;
  }
  // Someone else got there between the look and the join.
  return (await viewInvite(db, a.hash, a.athleteId)).kind === "mine" ? "joined" : "gone";
}

export type Athlete = { id: string; profile: Profile; race: Race | null /* the main one */; since: string; demo: boolean; ai: boolean };

type RaceRow = { id: string; race_id: string | null; name: string; day: string; km: string | number; climb: number | null; note: string; main: boolean };
const RACE = "r.id, r.race_id, r.name, r.day::text as day, r.km, r.climb, r.note, r.main";
const race = (r: RaceRow): Race => ({
  id: r.id, raceId: r.race_id, name: r.name, day: r.day, km: Number(r.km), climb: r.climb, note: r.note, main: r.main,
});

type AthleteRow = {
  athlete_id: string; name: string; hours: Profile["hours"]; days: number[]; injuries: string;
  started_at: Date | string; demo: boolean; ai_consented_at: Date | string | null;
  // The main race, if there is one.
  race_id_: string | null; race_race_id: string | null; race_name: string; race_day: string; race_km: string | number;
  race_climb: number | null; race_note: string;
};

const ATHLETE = `select p.athlete_id, p.name, p.hours, p.days, p.injuries, l.started_at, l.demo, l.ai_consented_at,
    r.id as race_id_, r.race_id as race_race_id, r.name as race_name, r.day::text as race_day, r.km as race_km,
    r.climb as race_climb, r.note as race_note, r.main as race_main
  from coaching_links l
  join coaching_profiles p on p.athlete_id = l.athlete_id
  left join coaching_races r on r.athlete_id = l.athlete_id and r.main
  where l.coach_id = $1 and l.ended_at is null`;

const athlete = (r: AthleteRow): Athlete => ({
  id: r.athlete_id,
  profile: { name: r.name, hours: r.hours, days: r.days, injuries: r.injuries },
  race: r.race_id_
    ? race({ id: r.race_id_, race_id: r.race_race_id, name: r.race_name, day: r.race_day, km: r.race_km, climb: r.race_climb,
        note: r.race_note, main: true })
    : null,
  since: iso(r.started_at),
  demo: r.demo,
  ai: r.ai_consented_at !== null,
});

const byName = new Intl.Collator("sr-Latn");

/** The coach's runners, by name in Serbian order. */
export async function listAthletes(db: Db, coachId: string): Promise<Athlete[]> {
  const { rows } = await db.query<AthleteRow>(ATHLETE, [coachId]);
  return rows.map(athlete).sort((a, b) => byName.compare(a.profile.name, b.profile.name));
}

export async function getAthlete(db: Db, coachId: string, athleteId: string): Promise<Athlete | null> {
  const { rows } = await db.query<AthleteRow>(`${ATHLETE} and l.athlete_id = $2`, [coachId, athleteId]);
  return rows[0] ? athlete(rows[0]) : null;
}

export type Me = {
  profile: Profile;
  races: Race[];
  coach: { name: string; since: string; consentedAt: string; aiConsentedAt: string | null } | null;
};

/** The runner's own view of themselves. Null if they never joined. */
export async function getMe(db: Db, athleteId: string): Promise<Me | null> {
  const { rows } = await db.query<{
    name: string; hours: Profile["hours"]; days: number[]; injuries: string;
    coach: string | null; started_at: Date | string | null; consented_at: Date | string | null; ai_consented_at: Date | string | null;
  }>(
    `select p.name, p.hours, p.days, p.injuries, c.name as coach, l.started_at, l.consented_at, l.ai_consented_at
       from coaching_profiles p
       left join coaching_links l on l.athlete_id = p.athlete_id and l.ended_at is null
       left join coaching_coaches c on c.user_id = l.coach_id
      where p.athlete_id = $1`,
    [athleteId],
  );
  const r = rows[0];
  if (!r) return null;
  return {
    profile: { name: r.name, hours: r.hours, days: r.days, injuries: r.injuries },
    races: (await listRaces(db, { athleteId })) ?? [],
    coach: r.started_at
      ? { name: r.coach ?? "", since: iso(r.started_at), consentedAt: iso(r.consented_at!), aiConsentedAt: r.ai_consented_at && iso(r.ai_consented_at) }
      : null,
  };
}

/** Changes the runner's own profile. Only one that exists. */
export async function saveProfile(db: Db, athleteId: string, p: Profile): Promise<boolean> {
  const { rows } = await db.query(
    `update coaching_profiles set name = $2, hours = $3, days = $4, injuries = $5, updated_at = now()
      where athlete_id = $1 returning 1`,
    [athleteId, p.name, p.hours, p.days, p.injuries],
  );
  return rows.length > 0;
}

/** With coachId: the coach acting, which needs an active link. Without: the runner. */
type Who = { athleteId: string; coachId?: string };

// $1 is the runner, $2 the coach or null. True when this person may touch the runner's races.
const ALLOWED = `(case when $2::text is null
    then exists (select 1 from coaching_profiles where athlete_id = $1)
    else exists (select 1 from coaching_links where athlete_id = $1 and coach_id = $2 and ended_at is null) end)`;

export async function listRaces(db: Db, who: Who): Promise<Race[] | null> {
  const { rows } = await db.query<RaceRow & { ok: boolean }>(
    `select ${ALLOWED} as ok, ${RACE} from (select 1) one
       left join coaching_races r on r.athlete_id = $1 and ${ALLOWED}
      order by r.day, r.name`,
    [who.athleteId, who.coachId ?? null],
  );
  if (!rows[0]?.ok) return null;
  return rows.filter((r) => r.id).map(race);
}

/** Adds or changes a race. Making one main makes the others not main. */
export async function saveRace(db: Db, who: Who, r: RaceInput & { id?: string; main: boolean }): Promise<Race | null> {
  const params = [who.athleteId, who.coachId ?? null, r.id ?? null, r.raceId, r.name, r.day, r.km, r.climb, r.note, r.main];
  const { rows } = await db.query<RaceRow>(
    `with ok as (select 1 where ${ALLOWED}),
     unmain as (
       update coaching_races set main = false, updated_at = now()
        where athlete_id = $1 and main and $10::boolean and id is distinct from $3::uuid and exists (select 1 from ok)
     ),
     changed as (
       update coaching_races r set race_id = $4, name = $5, day = $6::date, km = $7, climb = $8, note = $9, main = $10, updated_at = now()
        where r.id = $3::uuid and r.athlete_id = $1 and exists (select 1 from ok)
       returning ${RACE}
     ),
     added as (
       insert into coaching_races as r (athlete_id, race_id, name, day, km, climb, note, main, created_by)
       select $1, $4, $5, $6::date, $7, $8, $9, $10, coalesce($2, $1) from ok where $3::uuid is null
       returning ${RACE}
     )
     select * from changed union all select * from added`,
    params,
  );
  return rows[0] ? race(rows[0]) : null;
}

export async function removeRace(db: Db, who: Who, id: string): Promise<boolean> {
  const { rows } = await db.query(
    `delete from coaching_races where id = $3 and athlete_id = $1 and ${ALLOWED} returning 1`,
    [who.athleteId, who.coachId ?? null, id],
  );
  return rows.length > 0;
}

/** The separate consent to the coach's AI assistant. Needs an active coach; off clears the time. */
export async function setAiConsent(db: Db, athleteId: string, on: boolean): Promise<boolean> {
  const { rows } = await db.query(
    `update coaching_links set ai_consented_at = case when $2 then coalesce(ai_consented_at, now()) end
      where athlete_id = $1 and ended_at is null returning 1`,
    [athleteId, on],
  );
  return rows.length > 0;
}

/**
 * A made-up runner for the coach to try things on. Nobody can sign in as
 * "demo:…", and it has a main race 16 weeks away and nothing planned.
 */
export async function addDemo(db: Db, coachId: string): Promise<string> {
  const id = `demo:${randomUUID()}`;
  await db.query(
    `with link as (
       insert into coaching_links (coach_id, athlete_id, consent_version, demo) values ($1, $2, 'demo', true) returning athlete_id
     ), profile as (
       insert into coaching_profiles (athlete_id, name, hours, days) select athlete_id, 'Demo', '6-8', '{1,3,5,6}' from link
     )
     insert into coaching_races (athlete_id, name, day, km, climb, main, created_by)
     select athlete_id, 'Demo Trail', (now() at time zone 'Europe/Belgrade')::date + 112, 25, 1200, true, $1 from link`,
    [coachId, id],
  );
  return id;
}

// Everything about a demo runner, removed when its coaching ends.
const DEMO_DATA = ["coaching_runs", "coaching_planned", "coaching_races", "coaching_profiles", "coaching_links"];

/** Ends the active link. Either side may. A demo runner is deleted with it. */
export async function endCoaching(db: Db, by: { coachId: string; athleteId: string } | { athleteId: string }): Promise<boolean> {
  const coachId = "coachId" in by ? by.coachId : null;
  const { rows } = await db.query<{ demo: boolean }>(
    `update coaching_links set ended_at = now(), ended_by = case when $2::text is null then 'athlete' else 'coach' end
      where athlete_id = $1 and ended_at is null and ($2::text is null or coach_id = $2)
      returning demo`,
    [by.athleteId, coachId],
  );
  if (!rows[0]) return false;
  if (rows[0].demo) for (const t of DEMO_DATA) await db.query(`delete from ${t} where athlete_id = $1`, [by.athleteId]);
  return true;
}
