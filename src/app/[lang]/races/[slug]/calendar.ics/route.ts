import { notFound } from "next/navigation";
import { raceIcs } from "../../../../../lib/ics";
import { formatGain, formatKm, place } from "../../../../../lib/race-utils";
import { getRace } from "../../../../../lib/races";
import { hasLocale, localePath } from "../../../../../i18n";

// Built per request: the event links back to the race page on whichever host
// served it (goblin, localhost), and the app has no fixed site URL yet.

export async function GET(request: Request, { params }: { params: Promise<{ lang: string; slug: string }> }) {
  const { lang, slug } = await params;
  const race = await getRace(slug);
  if (!race || !hasLocale(lang)) notFound();

  const url = new URL(localePath(lang, `/races/${race.slug}`), request.url).toString();
  const distances = race.distances
    .map((d) => [d.name, formatKm(d.distance_km, lang), d.elevation_gain_m != null ? formatGain(d.elevation_gain_m, lang) : null, d.start_time].filter(Boolean).join(" · "))
    .join("\n");
  const body = raceIcs(race, { url, place: place(race, lang), description: `${distances}\n\n${url}` });

  return new Response(body, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="${race.slug}.ics"`,
    },
  });
}
