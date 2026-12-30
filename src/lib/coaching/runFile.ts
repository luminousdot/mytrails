// A run read from a watch's file, in the runner's browser. Only the figures leave the
// device, never the track. Pure: bytes in, figures or a problem out.
import { todayIn } from "./days.ts";
import type { FromFile, Lap } from "./report.ts";

export type RunFile = FromFile & { start: string; day: string; seconds: number; km: number | null };
/** unknown: not a file we read. damaged: is one, but broken. route: no times in it. sport: not a run. many: more runs in one zip. */
export type FileProblem = "unknown" | "damaged" | "route" | "sport" | "many" | "big";
export type ReadFile = { run: RunFile } | { problem: FileProblem };

export const MAX_FILE = 50 * 1024 * 1024;
const ON_FOOT = ["running", "hiking", "walking", "mountaineering", "generic"];

/** Told apart by what is inside, because phones don't always keep the ending. */
export async function readRunFile(bytes: Uint8Array<ArrayBuffer>): Promise<ReadFile> {
  if (bytes.length > MAX_FILE) return { problem: "big" };
  try {
    if (starts(bytes, 0, "PK\x03\x04")) {
      const inside = await unzip(bytes);
      return inside instanceof Uint8Array ? await readOne(inside) : inside;
    }
    return await readOne(bytes);
  } catch {
    return { problem: "damaged" };
  }
}

async function readOne(bytes: Uint8Array<ArrayBuffer>): Promise<ReadFile> {
  if (starts(bytes, 8, ".FIT")) return readFit(bytes);
  const head = new TextDecoder().decode(bytes.subarray(0, 4096));
  if (/<(?:\w+:)?gpx[\s>]/.test(head)) return readGpx(new TextDecoder().decode(bytes));
  return { problem: "unknown" };
}

const starts = (b: Uint8Array, at: number, text: string) => [...text].every((ch, i) => b[at + i] === ch.charCodeAt(0));
/** A figure within what a person can do, or null: a watch that didn't measure often writes 0 or a filler. */
const within = (x: number | null | undefined, min: number, max: number) => (typeof x === "number" && x >= min && x <= max ? x : null);
const wholeWithin = (x: number | null | undefined, min: number, max: number) => within(typeof x === "number" ? Math.round(x) : null, min, max);
const kmOf = (meters: number | null | undefined) => within(typeof meters === "number" ? Math.round(meters / 10) / 100 : null, 0.01, 500);

async function readFit(bytes: Uint8Array<ArrayBuffer>): Promise<ReadFile> {
  // Large, and only a runner with a file needs it.
  const { default: FitParser } = await import("fit-file-parser");
  const fit = await new FitParser({ force: false }).parseAsync(bytes.slice().buffer);
  const sessions = fit.sessions ?? [];
  if (!sessions.length) return { problem: fit.records?.length ? "damaged" : "route" };
  const session = sessions.filter((s) => !s.sport || ON_FOOT.includes(String(s.sport)))
    .sort((a, b) => (b.total_timer_time ?? 0) - (a.total_timer_time ?? 0))[0];
  if (!session) return { problem: "sport" };
  const seconds = wholeWithin(session.total_timer_time ?? session.total_elapsed_time, 1, 72 * 3600);
  const start = session.start_time;
  if (!seconds || !start || Number.isNaN(+start)) return { problem: "damaged" };
  const first = session.first_lap_index ?? 0;
  const own = sessions.length > 1 ? (fit.laps ?? []).slice(first, first + (session.num_laps ?? 0)) : (fit.laps ?? []);
  const laps = own.flatMap((l): Lap[] => {
    const time = wholeWithin(l.total_timer_time, 1, 72 * 3600);
    return time ? [{ seconds: time, km: kmOf(l.total_distance), climb: wholeWithin(l.total_ascent, 0, 30000), heart: wholeWithin(l.avg_heart_rate, 20, 250) }] : [];
  });
  return {
    run: {
      start: start.toISOString(), day: localDay(start, fit.activity), seconds, km: kmOf(session.total_distance),
      climb: wholeWithin(session.total_ascent, 0, 30000), heart: wholeWithin(session.avg_heart_rate, 20, 250),
      laps: laps.length > 1 && laps.length <= 500 ? laps : null,
    },
  };
}

/** The date on the runner's wrist. The file keeps its end in both times, so their gap is the time zone. */
function localDay(start: Date, activity?: { timestamp?: Date | string; local_timestamp?: Date | string }): string {
  const zone = activity?.timestamp && activity.local_timestamp ? +new Date(activity.local_timestamp) - +new Date(activity.timestamp) : NaN;
  return Math.abs(zone) <= 14 * 3_600_000 ? new Date(+start + zone).toISOString().slice(0, 10) : todayIn(start);
}

type Point = { lat: number; lon: number; at: number; ele: number | null; heart: number | null };

function readGpx(xml: string): ReadFile {
  const type = /<(?:\w+:)?trk>[\s\S]*?<(?:\w+:)?type>([^<]*)</.exec(xml.slice(0, 20000))?.[1] ?? "";
  if (/cycl|bik|ride|swim|ski|row/i.test(type)) return { problem: "sport" };
  const segments = xml.split(/<(?:\w+:)?trkseg\b/).slice(1).map(pointsOf).filter((s) => s.length > 1);
  if (!segments.length) return { problem: "route" };
  let [seconds, meters, climb] = [0, 0, 0];
  for (const s of segments) {
    for (let i = 1; i < s.length; i++) {
      const [time, moved] = [(s[i].at - s[i - 1].at) / 1000, between(s[i - 1], s[i])];
      meters += moved;
      // Over a minute almost standing still is a pause.
      if (time > 0 && !(time > 60 && moved / time < 0.5)) seconds += time;
    }
    climb += climbOf(s.flatMap((p) => (p.ele === null ? [] : [p.ele])));
  }
  const all = segments.flat();
  const hearts = all.flatMap((p) => (p.heart ? [p.heart] : []));
  const time = wholeWithin(seconds, 1, 72 * 3600);
  if (!time) return { problem: "damaged" };
  const start = new Date(all[0].at);
  return {
    run: {
      start: start.toISOString(), day: todayIn(start), seconds: time, km: kmOf(meters), laps: null,
      climb: all.some((p) => p.ele !== null) ? wholeWithin(climb, 0, 30000) : null,
      heart: hearts.length ? wholeWithin(hearts.reduce((a, b) => a + b, 0) / hearts.length, 20, 250) : null,
    },
  };
}

function pointsOf(segment: string): Point[] {
  const points: Point[] = [];
  for (const [, attributes, inside] of segment.matchAll(/<(?:\w+:)?trkpt\b([^>]*)>([\s\S]*?)<\/(?:\w+:)?trkpt>/g)) {
    const lat = /\blat=["']([-\d.]+)/.exec(attributes);
    const lon = /\blon=["']([-\d.]+)/.exec(attributes);
    const at = Date.parse(/<(?:\w+:)?time>([^<]+)</.exec(inside)?.[1].trim() ?? "");
    if (!lat || !lon || Number.isNaN(at)) continue;
    const ele = /<(?:\w+:)?ele>\s*([-\d.]+)/.exec(inside);
    const heart = /<(?:\w+:)?(?:hr|heartrate)>\s*(\d+)/.exec(inside);
    points.push({ lat: +lat[1], lon: +lon[1], at, ele: ele && +ele[1], heart: heart && +heart[1] });
  }
  return points;
}

/** Metres between two points. */
function between(a: Point, b: Point): number {
  const rad = Math.PI / 180;
  const h = Math.sin(((b.lat - a.lat) * rad) / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((b.lon - a.lon) * rad) / 2) ** 2;
  return 6371000 * 2 * Math.asin(Math.sqrt(h));
}

/** Metres climbed, counting a rise or a drop only once it reaches 5 m, so GPS noise doesn't add up. */
function climbOf(heights: number[]): number {
  let [from, sum] = [heights[0], 0];
  for (const h of heights) {
    if (h - from >= 5) sum += h - from;
    if (Math.abs(h - from) >= 5) from = h;
  }
  return sum;
}

/** The one run inside a zip, which is how Garmin Connect hands out an original file. */
async function unzip(b: Uint8Array<ArrayBuffer>): Promise<Uint8Array<ArrayBuffer> | { problem: FileProblem }> {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  let end = b.length - 22;
  while (end >= 0 && v.getUint32(end, true) !== 0x06054b50) end--;
  if (end < 0) return { problem: "damaged" };
  const files: { at: number; method: number; packed: number; size: number }[] = [];
  let at = v.getUint32(end + 16, true);
  for (let n = v.getUint16(end + 10, true); n > 0; n--) {
    if (v.getUint32(at, true) !== 0x02014b50) return { problem: "damaged" };
    const [name, extra, comment] = [v.getUint16(at + 28, true), v.getUint16(at + 30, true), v.getUint16(at + 32, true)];
    const path = new TextDecoder().decode(b.subarray(at + 46, at + 46 + name));
    if (/\.(fit|gpx)$/i.test(path) && !path.startsWith("__MACOSX/"))
      files.push({ at: v.getUint32(at + 42, true), method: v.getUint16(at + 10, true), packed: v.getUint32(at + 20, true), size: v.getUint32(at + 24, true) });
    at += 46 + name + extra + comment;
  }
  if (files.length !== 1) return { problem: files.length ? "many" : "unknown" };
  const [f] = files;
  if (f.size > MAX_FILE) return { problem: "big" };
  const from = f.at + 30 + v.getUint16(f.at + 26, true) + v.getUint16(f.at + 28, true);
  const packed = b.slice(from, from + f.packed);
  if (f.method === 0) return packed;
  if (f.method !== 8) return { problem: "damaged" };
  return new Uint8Array(await new Response(new Blob([packed]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).arrayBuffer());
}
