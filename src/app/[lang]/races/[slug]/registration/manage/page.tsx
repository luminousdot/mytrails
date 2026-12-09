import { Button, Column, Heading, Row, Text } from "@once-ui-system/core";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CancelRegistration } from "../../../../../../components/CancelRegistration";
import { DashboardTable } from "../../../../../../components/DashboardTable";
import { TopBar } from "../../../../../../components/TopBar";
import { fill, localePath } from "../../../../../../i18n";
import { pageLang } from "../../../../../../i18n/server";
import { getRace } from "../../../../../../lib/races";
import { registrationOrganizer } from "../../../../../../lib/registration-access";
import { entriesForRace, registrationSnapshot } from "../../../../../../lib/registrations";
import { registrationStatus } from "../../../../../../lib/registration-config";
import { manageRegistration } from "../../../../../../server/registration-actions";

export const metadata = { robots: { index: false, follow: false } };
type Props = {
  params: Promise<{ lang: string; slug: string }>;
  searchParams: Promise<{ q?: string; course?: string }>;
};

export default function ManagePage(props: Props) {
  return <><TopBar /><Suspense><Manage {...props} /></Suspense></>;
}

async function Manage({ params, searchParams }: Props) {
  const [{ lang, t }, { slug }, { q, course: selectedCourse }] = await Promise.all([pageLang(params), params, searchParams]);
  const race = await getRace(slug);
  if (!race?.registration || !await registrationOrganizer(race)) notFound();

  const text = t.registration;
  const url = localePath(lang, `/races/${slug}/registration`);
  const [entries, snapshot] = await Promise.all([entriesForRace(race.id), registrationSnapshot(race.id)]);
  const search = typeof q === "string" ? q.trim().toLowerCase() : "";
  const courses = race.registration.courses;
  const selected = courses.find(c => c.id === selectedCourse);
  const shown = entries.filter(e => !selected || e.course_id === selected.id).filter((entry) => `${entry.name} ${entry.email}`.toLowerCase().includes(search));
  const status = snapshot.paused ? "closed" : registrationStatus(race.registration);

  return (
    <Column as="main" id="main" maxWidth="m" marginX="auto" padding="24" gap="20">
      <Button variant="tertiary" prefixIcon="chevronLeft" href={url}>{race.name}</Button>
      <Heading as="h1">{text.manage}</Heading>
      <Text role="status">{text[status]}</Text>
      <Row gap="8" wrap>
        <form action={manageRegistration.bind(null, lang, slug, snapshot.paused ? "resume" : "pause")}>
          <Button type="submit" variant="secondary">{snapshot.paused ? text.resume : text.pause}</Button>
        </form>
        <Button variant="secondary" href={`${url}/manage/export`} download>{text.download}</Button>
      </Row>
      <Heading as="h2" textVariant="heading-strong-l">{text.startList}</Heading>
      <Row gap="8" wrap>
        <Button variant={selected ? "tertiary" : "secondary"} href={url+"/manage"}>{text.startList} · {entries.length}</Button>
        {courses.map(c => <Button key={c.id} variant={selected?.id===c.id?"secondary":"tertiary"}
          href={url+"/manage?course="+encodeURIComponent(c.id)}>{c.name || fill(text.km,{n:c.km ?? ""})} · {snapshot.counts[c.id] ?? 0}{c.capacity === null ? "" : " / "+c.capacity}</Button>)}
      </Row>
      <DashboardTable title={text.startList} headers={[t.dashboard.runner,text.course,text.cancel]} rows={shown.map(entry => {
        const course = courses.find(c=>c.id===entry.course_id);
        const label = course?.name || fill(text.km,{n:course?.km ?? ""});
        return {id:JSON.stringify([entry.user_id,entry.course_id]),search:[entry.name,entry.email,label].join(" "),cells:[
          <Column key="runner"><Text>{entry.name}</Text><Text onBackground="neutral-weak">{entry.email}</Text></Column>,label,
          <CancelRegistration key="cancel" action={manageRegistration.bind(null,lang,slug,"cancel")}>
            <input type="hidden" name="runner" value={entry.user_id}/><input type="hidden" name="course" value={entry.course_id}/>
          </CancelRegistration>
        ]};
      })} />
    </Column>
  );
}
