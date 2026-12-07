import { Column, Heading, Row, Text } from "@once-ui-system/core";
import { intlLocale, type Locale } from "../i18n";

const finishes = [
  ["2026-03-15","Niška Banja",12,380],
  ["2026-04-05","Kablar",24,1600],
  ["2026-05-24","Sokobanja",14,610],
  ["2026-07-12","Stara planina",22,980],
  ["2026-09-13","Suva planina",18,820],
  ["2026-11-08","Jelašnica",15,590],
] as const;

export function DemoSeason({lang}: {lang: Locale}) {
  const sr = lang === "sr";
  const km = finishes.reduce((sum,r)=>sum+r[2],0);
  const climb = finishes.reduce((sum,r)=>sum+r[3],0);
  const locale = intlLocale[lang];
  const date = new Intl.DateTimeFormat(locale,{day:"numeric",month:"short",timeZone:"UTC"});
  return <Column background="surface" padding="24" radius="l" gap="16">
    <Heading as="h2">{sr?"Moja sezona 2026 · demo":"My 2026 season · demo"}</Heading>
    <Text>{finishes.length} {sr?"završenih trka":"finishes"} · {km} km · {climb.toLocaleString(locale)} m D+</Text>
    {[...finishes].reverse().map(([day,place,distance,gain])=><Row key={day} horizontal="between" gap="12" wrap>
      <Text>{date.format(new Date(day))} · {place}</Text><Text>{distance} km · {gain.toLocaleString(locale)} m D+</Text>
    </Row>)}
  </Column>;
}
