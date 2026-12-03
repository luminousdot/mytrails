import type { Metadata } from "next";
import { Row } from "@once-ui-system/core";
import { notFound } from "next/navigation";
import { RaceMapLayout } from "../../../../../components/RaceMapLayout";
import { TopBar } from "../../../../../components/TopBar";
import { hasLocale } from "../../../../../i18n";
import { toDate } from "../../../../../lib/race-utils";
import { getProfile, getRace, getRaces, getRoute, getSampleAidStations } from "../../../../../lib/races";

// Mock of the map-first race page; the current page stays at /races/<slug>.
export const metadata: Metadata = { robots: { index: false } };

export default async function RaceMapPage({ params }: { params: Promise<{ lang: string; slug: string }> }) {
  const { lang, slug } = await params;
  const race = await getRace(slug);
  if (!race || !hasLocale(lang)) notFound();
  const [points, route, { races }, sampleAid] = await Promise.all([
    race.profile ? getProfile(race.id) : null,
    getRoute(race.id),
    getRaces(),
    getSampleAidStations(race.id),
  ]);
  // Sample stations fill in only where the race has none of its own.
  const withAid = sampleAid
    ? {
        ...race,
        distances: race.distances.map((d) =>
          d.aid_stations?.length || !d.name || !sampleAid[d.name] ? d : { ...d, aid_stations: sampleAid[d.name] },
        ),
      }
    : race;
  const start = toDate(race.date_start);
  const sameMonth = races.filter((r) => {
    const d = toDate(r.date_start);
    return r.id !== race.id && d.getFullYear() === start.getFullYear() && d.getMonth() === start.getMonth();
  });
  return (
    <>
      {/* Phones keep the usual bar; wider screens get the floating header in the layout. */}
      <Row hide s={{ hide: false }} fillWidth>
        <TopBar />
      </Row>
      <RaceMapLayout race={withAid} points={points} route={route} sameMonth={sameMonth} sampleAid={Boolean(sampleAid)} />
    </>
  );
}
