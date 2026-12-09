import { Button, Column, Feedback, Heading, Input, Row, Text } from "@once-ui-system/core";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { TopBar } from "../../../../../components/TopBar";
import { fill, localePath } from "../../../../../i18n";
import { pageLang } from "../../../../../i18n/server";
import { getSession } from "../../../../../lib/auth/session";
import { formatDates } from "../../../../../lib/race-utils";
import { getRace } from "../../../../../lib/races";
import { registrationOrganizer } from "../../../../../lib/registration-access";
import { registrationStatus } from "../../../../../lib/registration-config";
import { entriesForRunner, registrationSnapshot } from "../../../../../lib/registrations";
import { submitRegistration } from "../../../../../server/registration-actions";

export const metadata = { robots: { index: false, follow: false } };

type Props = {
  params: Promise<{ lang: string; slug: string }>;
  searchParams: Promise<{ result?: string }>;
};

export default function RegistrationPage(props: Props) {
  return <><TopBar /><Suspense><Registration {...props} /></Suspense></>;
}

async function Registration({ params, searchParams }: Props) {
  const [{ lang, t }, { slug }, { result }, session] = await Promise.all([pageLang(params), params, searchParams, getSession()]);
  const race = await getRace(slug);
  if (!race?.registration) notFound();

  const text = t.registration;
  const url = localePath(lang, `/races/${slug}/registration`);
  const [snapshot, own, organizer] = await Promise.all([
    registrationSnapshot(race.id),
    session ? entriesForRunner(session.user.id) : [],
    session ? registrationOrganizer(race) : null,
  ]);
  const status = snapshot.paused ? "closed" : registrationStatus(race.registration);
  const feedback = result === "registered" || result === "already" || result === "emailUnavailable" ||
    result === "full" || result === "closed" || result === "invalid" ? result : null;
  const positive = feedback === "registered" || feedback === "already" || feedback === "emailUnavailable";
  const emailOkay = session?.user.emailVerified && !session.user.email.endsWith(".invalid");

  return (
    <Column as="main" id="main" maxWidth="m" marginX="auto" padding="24" gap="24">
      <Row wrap gap="8">
        <Button variant="tertiary" prefixIcon="chevronLeft" href={localePath(lang, `/races/${slug}`)}>{race.name}</Button>
        {organizer && <Button variant="secondary" href={`${url}/manage`}>{text.manage}</Button>}
      </Row>
      <Column gap="8">
        <Heading as="h1">{text.title}</Heading>
        <Text>{race.name} · {formatDates(race, lang, true)}</Text>
        <Text onBackground="neutral-weak">{text[status]}</Text>
      </Column>
      {feedback && <Feedback tone={positive ? "success" : "danger"} title={text[feedback]} />}
      {status === "open" && !emailOkay && (
        <Column gap="8">
          {session && <Text>{text.invalid}</Text>}
          <Button variant="secondary" href={`${localePath(lang, "/login")}?next=${encodeURIComponent(url)}`}>{t.auth.signIn}</Button>
        </Column>
      )}
      {race.registration.courses.map((course) => {
        const remaining = course.capacity == null ? null : Math.max(0, course.capacity - (snapshot.counts[course.id] ?? 0));
        const entered = own.some((entry) => entry.race_id === race.id && entry.course_id === course.id);
        const enteredOther = !entered && own.some((entry) => entry.race_id === race.id);
        return (
          <Column key={course.id} background="surface" radius="l" padding="16" gap="12">
            <Heading as="h2" textVariant="heading-strong-s">{course.name || fill(text.km, { n: course.km ?? "" })}</Heading>
            {entered ? (
              <Button variant="secondary" href={localePath(lang, "/my-races")}>{text.entries}</Button>
            ) : (
              <>
                {remaining !== null && <Text>{remaining === 0 ? text.full : fill(text.places, { n: remaining })}</Text>}
                {enteredOther && <Text onBackground="neutral-weak">{text.oneCourse}</Text>}
                {status === "open" && remaining !== 0 && session && emailOkay && !enteredOther && (
                  <form action={submitRegistration.bind(null, lang, slug, course.id)}>
                    <Column gap="12">
                      <Input id={`name-${course.id}`} name="name" label={text.name} defaultValue={session.user.name}
                        required maxLength={120} autoComplete="name" className="interactive-field" focusRing />
                      <Text textVariant="body-default-s">{text.accountEmail} · {session.user.email}</Text>
                      <Button type="submit">{text.signup}</Button>
                    </Column>
                  </form>
                )}
              </>
            )}
          </Column>
        );
      })}
    </Column>
  );
}
