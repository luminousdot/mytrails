import "server-only";

import { cacheTag } from "next/cache";
import path from "node:path";
import { parseGpx } from "./gpx";
import { readDoc, readUploadText, saveUpload, writeDoc } from "./store";
import type { DataReport, RaceDraft, Submission, SubmissionStatus } from "./organizer-types";
import type { Race } from "./types";

// Storage itself (files locally, Postgres and Blob on Vercel) lives in store.ts.

function reference(): string {
  // No 0/O or 1/I, so it reads back over the phone.
  const alphabet = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
  let s = "";
  for (let i = 0; i < 4; i++) s += alphabet[Math.floor(Math.random() * alphabet.length)];
  return `MT-${s}`;
}

function slugify(s: string): string {
  return s
    .toLowerCase()
    .replace(/đ/g, "dj")
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

/** Saves an uploaded file as uploads/<id>/<name><ext> and returns its address. */
export async function storeUpload(id: string, file: File, name: string): Promise<string> {
  const ext = path.extname(file.name).toLowerCase().replace(/[^.a-z0-9]/g, "") || "";
  return saveUpload(id, `${name}${ext}`, file);
}

export async function newSubmissionId(): Promise<string> {
  const existing = new Set((await readDoc<Submission[]>("submissions", [])).map((s) => s.id));
  let id = reference();
  while (existing.has(id)) id = reference();
  return id;
}

export async function createSubmission(submission: Submission): Promise<Submission> {
  const all = await readDoc<Submission[]>("submissions", []);
  all.push(submission);
  await writeDoc("submissions", all);
  return submission;
}

// Cached so pages can prerender; the server actions expire these tags on every write.
export const SUBMISSIONS_TAG = "organizer-submissions";
export const PUBLISHED_TAG = "organizer-published";
export const REPORTS_TAG = "data-reports";

export async function listSubmissions(status?: SubmissionStatus): Promise<Submission[]> {
  "use cache";
  cacheTag(SUBMISSIONS_TAG);
  const all = await readDoc<Submission[]>("submissions", []);
  return all
    .filter((s) => !status || s.status === status)
    .sort((a, b) => b.submitted_at.localeCompare(a.submitted_at));
}

export async function getSubmission(id: string): Promise<Submission | null> {
  return (await listSubmissions()).find((s) => s.id === id) ?? null;
}

/** Races organisers published, keyed by race id; they override the demo data. */
export async function getPublished(): Promise<Race[]> {
  "use cache";
  cacheTag(PUBLISHED_TAG);
  return readDoc<Race[]>("published", []);
}

async function geocode(city: string, country: string): Promise<[number, number] | null> {
  try {
    const url = `https://nominatim.openstreetmap.org/search?${new URLSearchParams({ q: `${city}, ${country}`, format: "json", limit: "1" })}`;
    const res = await fetch(url, { headers: { "User-Agent": "mytrail.run/0.1 (trail race calendar; https://www.getmytrail.run)" } });
    const hits = (await res.json()) as { lat: string; lon: string }[];
    return hits[0] ? [Number(hits[0].lon), Number(hits[0].lat)] : null;
  } catch {
    return null;
  }
}

/** Turns an approved draft into a calendar race, writing its elevation profile when a GPX came with it. */
async function toRace(s: Submission, existing: Race | undefined): Promise<Race> {
  const d: RaceDraft = s.race;
  const id = existing?.id ?? `org-${s.id.toLowerCase()}`;
  const distances = [...d.distances]
    .sort((a, b) => (b.distance_km ?? 0) - (a.distance_km ?? 0))
    .map((x) => ({
      name: x.name || undefined,
      distance_km: x.distance_km ?? undefined,
      elevation_gain_m: x.elevation_gain_m ?? undefined,
      time_limit_hours: x.time_limit_hours ?? undefined,
      start_time: x.start_time || undefined,
      aid_stations: x.aid_stations.filter((a) => a.km != null).map((a) => ({ name: a.name, km: a.km as number })),
      gpx_url: x.gpx_url,
    }));

  // The longest distance with a GPX gives the profile, and its start the map position.
  let profile: Race["profile"];
  let start: [number, number] | null = null;
  const withGpx = distances.find((x) => x.gpx_url);
  if (withGpx?.gpx_url) {
    const xml = await readUploadText(withGpx.gpx_url);
    const track = xml ? parseGpx(xml) : null;
    if (track) {
      await writeDoc(`profiles/${id}`, track.profile);
      profile = {
        distance_km: track.distance_km,
        elevation_gain_m: track.elevation_gain_m,
        elevation_loss_m: track.elevation_loss_m,
        max_m: track.max_m,
        min_m: track.min_m,
        url: withGpx.gpx_url,
        distance_name: withGpx.name ?? null,
      };
      start = [track.start[1], track.start[0]];
    }
  }
  const position =
    d.position ?? start ?? (await geocode(d.city, d.country)) ?? (existing ? [existing.lng, existing.lat] : [20.46, 44.81]);

  const photos = d.photos ?? [];
  const registration = d.registration_mode === "mytrails" && d.registration && s.organizer_user_id
    ? {
        ...d.registration,
        submissionId: s.id,
        courses: d.distances.flatMap((course, index) => course.registration_enabled === false ? [] : [{
          id: `${s.id}-${index + 1}`,
          name: course.name,
          km: course.distance_km ?? undefined,
          capacity: course.registration_capacity ?? null,
        }]),
      }
    : undefined;
  return {
    ...(existing ?? {}),
    id,
    slug: existing?.slug ?? slugify(d.name),
    name: d.name,
    country: d.country,
    city: d.city,
    date_start: d.date_start,
    date_end: d.date_end || undefined,
    lat: position[1],
    lng: position[0],
    website: d.website || existing?.website,
    registration_url: d.registration_mode && d.registration_mode !== "external"
      ? undefined : d.registration_url || existing?.registration_url,
    registration_mode: d.registration_mode,
    registration,
    description: d.description || existing?.description,
    cover: photos[0] ? { url: photos[0], source: "organiser" } : existing?.cover,
    photos: photos.slice(1),
    profile: profile ?? existing?.profile,
    distances,
    organizer: { name: s.organizer.name, since: new Date().toISOString().slice(0, 10) },
    sources: ["organiser", ...(existing?.sources ?? []).filter((x) => x !== "organiser")],
    source: "organiser",
  };
}

export async function reviewSubmission(
  id: string,
  decision: "approved" | "rejected",
  note: string,
  findListed: (raceId: string) => Promise<Race | undefined>,
): Promise<Submission> {
  const all = await readDoc<Submission[]>("submissions", []);
  const s = all.find((x) => x.id === id);
  if (!s) throw new Error(`No submission ${id}`);

  if (decision === "approved") {
    const published = await readDoc<Race[]>("published", []);
    const existing = s.claim ? (published.find((r) => r.id === s.claim?.raceId) ?? (await findListed(s.claim.raceId))) : undefined;
    if (existing?.registration && existing.registration.submissionId !== s.id) throw new Error("This race already has mytrail.run registration");
    const race = await toRace(s, existing);
    const taken = new Set(published.filter((r) => r.id !== race.id).map((r) => r.slug));
    if (!existing && taken.has(race.slug)) race.slug = `${race.slug}-${race.date_start.slice(0, 4)}`;
    await writeDoc("published", [...published.filter((r) => r.id !== race.id), race]);
    s.published_slug = race.slug;
  }

  s.status = decision;
  s.reviewed_at = new Date().toISOString();
  s.review_note = note || undefined;
  await writeDoc("submissions", all);
  return s;
}

/** The elevation track of an uploaded GPX, for the review preview. */
export async function readUploadedTrack(gpxUrl: string) {
  "use cache";
  cacheTag(SUBMISSIONS_TAG);
  const xml = await readUploadText(gpxUrl);
  return xml ? parseGpx(xml) : null;
}

export async function createReport(report: Omit<DataReport, "id">): Promise<DataReport> {
  const all = await readDoc<DataReport[]>("reports", []);
  const existing = new Set(all.map((r) => r.id));
  let id = reference().replace("MT-", "R-");
  while (existing.has(id)) id = reference().replace("MT-", "R-");
  const saved = { ...report, id };
  await writeDoc("reports", [...all, saved]);
  return saved;
}

/** Newest first. */
export async function listReports(): Promise<DataReport[]> {
  "use cache";
  cacheTag(REPORTS_TAG);
  const all = await readDoc<DataReport[]>("reports", []);
  return all.sort((a, b) => b.sent_at.localeCompare(a.sent_at));
}

export async function markReportDone(id: string): Promise<void> {
  const all = await readDoc<DataReport[]>("reports", []);
  const report = all.find((r) => r.id === id);
  if (!report) throw new Error(`No report ${id}`);
  report.status = "done";
  await writeDoc("reports", all);
}

/**
 * Removes a race from the published list (organiser-submitted races).
 * For crawled races that are not in the published list this has no effect;
 * use hideRace instead.
 */
export async function deletePublishedRace(raceId: string): Promise<void> {
  const published = await readDoc<Race[]>("published", []);
  await writeDoc("published", published.filter((r) => r.id !== raceId));
}

/**
 * Hides a crawled race from the calendar by adding its id to a blocklist.
 * Organisers' own races (source === "organiser") are removed from the
 * published list instead; this only applies to crawled ones.
 */
export async function hideRace(raceId: string): Promise<void> {
  const hidden = await readDoc<string[]>("hidden-races", []);
  if (!hidden.includes(raceId)) {
    await writeDoc("hidden-races", [...hidden, raceId]);
  }
}

export async function unhideRace(raceId: string): Promise<void> {
  const hidden = await readDoc<string[]>("hidden-races", []);
  await writeDoc("hidden-races", hidden.filter((id) => id !== raceId));
}

/** Cached under PUBLISHED_TAG, since hiding changes what the calendar shows. */
async function hiddenRaceIdList(): Promise<string[]> {
  "use cache";
  cacheTag(PUBLISHED_TAG);
  return readDoc<string[]>("hidden-races", []);
}

export async function getHiddenRaceIds(): Promise<Set<string>> {
  return new Set(await hiddenRaceIdList());
}
