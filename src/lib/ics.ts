import type { Race } from "./types";
import { firstStart } from "./race-utils";

// One race as an iCalendar file, for "Add to calendar". A start time from the
// organiser makes a timed event in local (floating) time, which is what a
// runner expects for a race in their own region; without one it is all-day.

const escape = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
const compact = (iso: string) => iso.replace(/-/g, "");

function nextDay(iso: string): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

/** RFC 5545 lines are folded at 75 octets; continuation lines start with a space. */
function fold(line: string): string {
  const bytes = new TextEncoder().encode(line);
  if (bytes.length <= 75) return line;
  const out: string[] = [];
  let current = "";
  for (const ch of line) {
    const limit = out.length === 0 ? 75 : 74;
    if (new TextEncoder().encode(current + ch).length > limit) {
      out.push(current);
      current = "";
    }
    current += ch;
  }
  out.push(current);
  return out.join("\r\n ");
}

export function raceIcs(race: Race, opts: { url: string; place: string; description: string }): string {
  const start = firstStart(race);
  const when = start
    ? [`DTSTART:${compact(race.date_start)}T${start.replace(":", "")}00`, `DURATION:PT4H`]
    : [`DTSTART;VALUE=DATE:${compact(race.date_start)}`, `DTEND;VALUE=DATE:${compact(nextDay(race.date_end ?? race.date_start))}`];
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//mytrail.run//Race calendar//EN",
    "CALSCALE:GREGORIAN",
    "BEGIN:VEVENT",
    `UID:${race.id}@getmytrail.run`,
    `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, "").slice(0, 15)}Z`,
    ...when,
    `SUMMARY:${escape(race.name)}`,
    `LOCATION:${escape(opts.place)}`,
    `GEO:${race.lat};${race.lng}`,
    `DESCRIPTION:${escape(opts.description)}`,
    `URL:${opts.url}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  return lines.map(fold).join("\r\n") + "\r\n";
}
