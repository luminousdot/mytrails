import { Row } from "@once-ui-system/core";
import { toDate } from "../lib/race-utils";
import type { RoutePoint } from "../lib/climbs";
import { getRaces, getSampleAidStations } from "../lib/races";
import type { Race } from "../lib/types";
import { RaceMapLayout } from "./RaceMapLayout";
import { TopBar } from "./TopBar";

/**
 * The map-first race page, for races with a GPX course: the course
 * full-bleed with the race, elevation and planning around it.
 */
export async function RaceMapView({
  race,
  points,
  route,
}: {
  race: Race;
  points: [number, number][];
  route: RoutePoint[];
}) {
  const [{ races }, sampleAid] = await Promise.all([getRaces(), getSampleAidStations(race.id)]);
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
