import { Button, Column, Grid, Heading, Row, SmartLink, Text } from "@once-ui-system/core";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { OrganizerShell } from "../../../components/organizer/OrganizerShell";
import { DemoSeason } from "../../../components/DemoSeason";
import { MyRaces } from "../../../components/MyRaces";
import { MyRegistrations } from "../../../components/MyRegistrations";
import { pageLang } from "../../../i18n/server";
import { localePath } from "../../../i18n";
import { getSession } from "../../../lib/auth/session";
import { getRaces } from "../../../lib/races";
import { listSubmissions } from "../../../lib/organizer";
import { entriesForRunner, registrationSnapshot } from "../../../lib/registrations";
import { daysUntil, formatDates } from "../../../lib/race-utils";

type Props = { params: Promise<{lang:string}>; searchParams: Promise<{view?:string}> };
export const metadata = { robots: {index:false, follow:false} };

export default function Page(props: Props) {
  return <Suspense fallback={null}><Dashboard {...props}/></Suspense>;
}

async function Dashboard({params,searchParams}: Props) {
  const {lang,t} = await pageLang(params);
  const organizer = (await searchParams).view === "organizer";
  const path = (slug: string) => localePath(lang,slug);
  const me = path("/me");
  const session = await getSession();
  if (!session) redirect(path("/login")+"?next="+encodeURIComponent(me+(organizer ? "?view=organizer" : "")));
  const {races} = await getRaces();
  const d = t.dashboard;
  const entries = organizer ? [] : await entriesForRunner(session.user.id);
  const next = races.filter(r => daysUntil(r.date_start) >= 0 && entries.some(e => e.race_id === r.id))
    .sort((a,b)=>a.date_start.localeCompare(b.date_start))[0];
  const courseNames = next?.registration?.courses.filter(c=>entries.some(e=>e.race_id===next.id && e.course_id===c.id)).map(c=>c.name || (c.km+" km"));
  const submissions = organizer ? (await listSubmissions()).filter(s=>s.organizer_user_id===session.user.id) : [];
  const approvedSlugs = new Set(submissions.filter(s => s.status === "approved").map(s => s.published_slug));
  const nextManaged = races.filter(r => approvedSlugs.has(r.slug) && daysUntil(r.date_start) >= 0)
    .sort((a,b) => a.date_start.localeCompare(b.date_start))[0];
  return <OrganizerShell width="l">
    <Heading as="h1">{t.me.menu}</Heading>
    <Row gap="8" wrap>
      <Button variant={!organizer?"primary":"secondary"} href={me}>{d.runner}</Button>
      <Button variant={organizer?"primary":"secondary"} href={me+"?view=organizer"}>{d.organizer}</Button>
      <Button variant="tertiary" href={path("/me/strava")}>Strava</Button>
    </Row>
    {organizer ? <>
      {nextManaged && <Column gap="12" background="surface" padding="24" radius="l">
        <Heading as="h2">{d.nextManaged}</Heading><SmartLink href={path("/races/"+nextManaged.slug)}>{nextManaged.name}</SmartLink>
        <Text>{formatDates(nextManaged,lang)}</Text>
      </Column>}
      <Heading as="h2">{d.submissions}</Heading>
      <Row gap="12" wrap><Button href={path("/organizers/new")}>{t.org.addRace}</Button><Button variant="secondary" href={path("/organizers")}>{t.org.listedTitle}</Button></Row>
      {submissions.length===0 && <Text>{d.noSubmissions}</Text>}
      <Grid columns="2" gap="16" s={{columns:"1"}}>{await Promise.all(submissions.map(async s=>{
        const race = s.status==="approved" ? races.find(r=>r.slug===s.published_slug || r.id===s.claim?.raceId) : undefined;
        const hosted = race?.registration?.submissionId===s.id ? race.registration : undefined;
        const snapshot = hosted && race ? await registrationSnapshot(race.id) : undefined;
        return <Column key={s.id} background="surface" padding="24" radius="l" gap="12">
          <Heading as="h3">{race?.name || s.claim?.name || s.race.name}</Heading>
          <Text>{t.review[s.status==="approved"?"published":s.status==="pending"?"pending":"rejected"]} · {s.id}</Text>
          {race && <SmartLink href={path("/races/"+race.slug)}>{formatDates(race,lang)} · {race.name}</SmartLink>}
          {snapshot && hosted && race && <>{hosted.courses.map(c=><Text key={c.id}>{c.name || (c.km+" km")} · {snapshot.counts[c.id] ?? 0}{c.capacity ? " / "+c.capacity : ""}</Text>)}<Button href={path("/races/"+race.slug+"/registration/manage")}>{t.registration.startList}</Button></>}
          {!hosted && race?.registration_url && <SmartLink href={race.registration_url}>{d.external}</SmartLink>}
        </Column>;
      }))}</Grid>
    </> : <>
      {process.env.NODE_ENV === "development" && session.user.email === "vlada-preview@example.test" && <DemoSeason lang={lang}/>}
      <Column padding="24" background="surface" radius="l" gap="12">
        <Heading as="h2">{d.next}</Heading>
        {next ? <><SmartLink href={path("/races/"+next.slug)}>{next.name}</SmartLink><Text>{[formatDates(next,lang),...(courseNames ?? [])].join(" · ")}</Text></> : <><Text>{d.empty}</Text><Button href={path("/calendar")}>{t.nav.calendar}</Button></>}
      </Column>
      <MyRegistrations races={races} lang={lang}/>
      <Heading as="h2">{t.nav.savedRaces}</Heading><MyRaces races={races}/>
    </>}
  </OrganizerShell>;
}
