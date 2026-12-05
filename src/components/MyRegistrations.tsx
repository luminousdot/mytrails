import { Button, Column, Heading, Row, Text } from "@once-ui-system/core";
import { CancelRegistration } from "./CancelRegistration";
import { fill, getDictionary, localePath, type Locale } from "../i18n";
import { getSession } from "../lib/auth/session";
import { listSubmissions } from "../lib/organizer";
import { entriesForRunner } from "../lib/registrations";
import type { Race } from "../lib/types";
import { cancelRunnerRegistration } from "../server/registration-actions";

export async function MyRegistrations({ races, lang }: { races: Race[]; lang: Locale }) {
  const session = await getSession();
  if (!session) return null;
  const t = getDictionary(lang).registration;
  const [entries, submissions] = await Promise.all([
    entriesForRunner(session.user.id),
    listSubmissions("approved"),
  ]);
  const owned = new Set(submissions.filter((submission) => submission.organizer_user_id === session.user.id).map((submission) => submission.id));
  const byId = new Map(races.map((race) => [race.id, race]));
  const managed = races.filter((race) => race.registration && owned.has(race.registration.submissionId));

  return (
    <Column gap="12">
      <Heading as="h2" textVariant="heading-strong-l">{t.entries}</Heading>
      {entries.length === 0 && <Text onBackground="neutral-weak">{t.none}</Text>}
      {entries.map((entry) => {
        const race = byId.get(entry.race_id);
        const course = race?.registration?.courses.find((item) => item.id === entry.course_id);
        return (
          <Row key={`${entry.race_id}/${entry.course_id}`} padding="12" background="surface" radius="m" gap="8" wrap vertical="center" horizontal="between">
            <Row gap="8" vertical="center" wrap>
              <Text>{race?.name ?? entry.race_id}</Text>
              {course && <Text onBackground="neutral-weak">{course.name || fill(t.km, { n: course.km ?? "" })}</Text>}
              {race && <Button size="s" variant="tertiary" href={localePath(lang, `/races/${race.slug}/registration`)} suffixIcon="chevronRight">{t.title}</Button>}
            </Row>
            <CancelRegistration action={cancelRunnerRegistration.bind(null, lang, entry.race_id, entry.course_id)} />
          </Row>
        );
      })}
      {managed.map((race) => (
        <Row key={race.id} padding="12" background="surface" radius="m" gap="8" wrap vertical="center" horizontal="between">
          <Text>{race.name}</Text>
          <Button variant="secondary" size="s" href={localePath(lang, `/races/${race.slug}/registration/manage`)}>{t.manage}</Button>
        </Row>
      ))}
    </Column>
  );
}
