import { Button, Column, Heading, Input, Row, Text } from "@once-ui-system/core";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CancelRegistration } from "../../../../../../components/CancelRegistration";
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
  searchParams: Promise<{ q?: string }>;
};

export default function ManagePage(props: Props) {
  return <><TopBar /><Suspense><Manage {...props} /></Suspense></>;
}

async function Manage({ params, searchParams }: Props) {
  const [{ lang, t }, { slug }, { q }] = await Promise.all([pageLang(params), params, searchParams]);
  const race = await getRace(slug);
  if (!race?.registration || !await registrationOrganizer(race)) notFound();

  const text = t.registration;
  const url = localePath(lang, `/races/${slug}/registration`);
  const [entries, snapshot] = await Promise.all([entriesForRace(race.id), registrationSnapshot(race.id)]);
  const search = typeof q === "string" ? q.trim().toLowerCase() : "";
  const shown = entries.filter((entry) => `${entry.name} ${entry.email}`.toLowerCase().includes(search));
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
      <form action={`${url}/manage`}>
        <Row gap="8" vertical="center">
          <Input id="entry-search" name="q" label={text.search} defaultValue={typeof q === "string" ? q : ""}
            className="interactive-field" focusRing />
          <Button type="submit" variant="secondary">{text.searchAction}</Button>
        </Row>
      </form>
      {race.registration.courses.map((course) => {
        const total = snapshot.counts[course.id] ?? 0;
        const runners = shown.filter((entry) => entry.course_id === course.id);
        return (
          <Column key={course.id} gap="8" background="surface" radius="l" padding="16">
            <Heading as="h3" textVariant="heading-strong-s">{course.name || fill(text.km, { n: course.km ?? "" })}</Heading>
            <Text onBackground="neutral-weak">{total}{course.capacity == null ? "" : ` / ${course.capacity}`}</Text>
            {runners.length === 0 && <Text onBackground="neutral-weak">{search ? t.table.noResults : text.none}</Text>}
            {runners.map((entry) => (
              <Row key={entry.user_id} paddingY="8" gap="8" vertical="center" horizontal="between" wrap>
                <Column>
                  <Text>{entry.name}</Text>
                  <Text textVariant="body-default-s" onBackground="neutral-weak">{entry.email}</Text>
                </Column>
                <CancelRegistration action={manageRegistration.bind(null, lang, slug, "cancel")}>
                  <input type="hidden" name="runner" value={entry.user_id} />
                  <input type="hidden" name="course" value={course.id} />
                </CancelRegistration>
              </Row>
            ))}
          </Column>
        );
      })}
    </Column>
  );
}
