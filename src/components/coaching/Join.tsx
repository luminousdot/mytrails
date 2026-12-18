"use client";

import { Button, Checkbox, Column, Feedback, Heading, Icon, ProgressBar, Row, Text } from "@once-ui-system/core";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { fill, localePath } from "../../i18n";
import { useI18n } from "../../i18n/I18nProvider";
import { cleanRace, type RaceInput } from "../../lib/coaching/days";
import { CONSENT_VERSION, cleanProfile, type Profile } from "../../lib/coaching/person";
import { acceptInvite } from "./api";
import { ProfileFields } from "./ProfileFields";
import { RacePicker } from "./RacePicker";

/** The frame of every joining step: where you are, a heading, the content and the way on. */
export function JoinStep({ step, title, children, actions }: { step: number; title: string; children: ReactNode; actions: ReactNode }) {
  const { t } = useI18n();
  const j = t.coaching.join;
  return (
    <Column fillWidth gap="32" style={{ maxWidth: 440 }}>
      <Column fillWidth gap="8">
        <Text textVariant="label-default-s" onBackground="neutral-medium">{fill(j.step, { n: step })}</Text>
        <ProgressBar size="s" showLabel={false} value={step} max={3} aria-label={j.progress} />
      </Column>
      <Heading as="h1" textVariant="heading-strong-xl" wrap="balance">{title}</Heading>
      {children}
      <Column fillWidth gap="8">{actions}</Column>
    </Column>
  );
}

/** What the coach will see. Shown before sign-in too. */
export function CoachSees({ coach, heading = true, sees }: { coach: string; heading?: boolean; sees?: readonly string[] }) {
  const { t } = useI18n();
  const j = t.coaching.join;
  return (
    <Column fillWidth gap="16">
      {heading && <Text as="h2" textVariant="label-strong-m">{fill(j.seesTitle, { coach })}</Text>}
      <Column as="ul" gap="12" style={{ listStyle: "none", padding: 0, margin: 0 }}>
        {(sees ?? j.sees).map((s) => (
          <Row as="li" key={s} gap="12" vertical="start">
            <Icon name="check" size="s" onBackground="brand-medium" />
            <Text textVariant="body-default-m">{fill(s, { coach })}</Text>
          </Row>
        ))}
      </Column>
      <Text textVariant="body-default-m" onBackground="neutral-medium" wrap="pretty">{fill(j.nobody, { coach })}</Text>
    </Column>
  );
}

type Problem = "failed" | "dropped" | "consentChanged" | null;

/**
 * Steps 2 and 3 of joining, for someone signed in: consent, then a few questions.
 * Nothing is saved until the last button, which sends everything at once; sending
 * again is safe.
 */
export function Join({ token, coach, saved }: { token: string; coach: string; saved?: Profile }) {
  const { lang, t } = useI18n();
  const j = t.coaching.join;
  const router = useRouter();
  const [step, setStep] = useState<2 | 3>(2);
  const [adult, setAdult] = useState(false);
  const [health, setHealth] = useState(false);
  const [ai, setAi] = useState(false);
  const [askedConsent, setAskedConsent] = useState(false);
  // Someone joining again starts from what they saved before.
  const [profile, setProfile] = useState<Profile>(saved ?? { name: "", hours: null, days: [], injuries: "" });
  const [race, setRace] = useState<RaceInput | null>(null);
  const [askedAbout, setAskedAbout] = useState(false);
  const [sending, setSending] = useState(false);
  const [problem, setProblem] = useState<Problem>(null);
  const [ended, setEnded] = useState<"gone" | "own" | "hasCoach" | null>(null);

  const clean = cleanProfile(profile);
  const raceOk = race === null || cleanRace(race) !== null;

  async function send() {
    setAskedAbout(true);
    if (!clean || !raceOk) return;
    setSending(true);
    setProblem(null);
    const r = await acceptInvite({ token, adult, health, ai, consent: CONSENT_VERSION, profile: clean, race: race && cleanRace(race) });
    setSending(false);
    if (r.status === 200) return router.replace(localePath(lang, "/coach/training"));
    if (r.status === 410) return setEnded("gone");
    if (r.status === 409 && r.data.error === "own") return setEnded("own");
    if (r.status === 409 && r.data.error === "has coach") return setEnded("hasCoach");
    if (r.status === 409) {
      setStep(2);
      return setProblem("consentChanged");
    }
    setProblem(r.status === 0 ? "dropped" : "failed");
  }

  if (ended) return <JoinEnded kind={ended} />;

  if (step === 2)
    return (
      <JoinStep step={2} title={fill(j.seesTitle, { coach })} actions={
        <Button fillWidth size="l" onClick={() => (adult && health ? (setProblem(null), setStep(3)) : setAskedConsent(true))}>{j.next}</Button>
      }>
        <CoachSees coach={coach} heading={false} />
        {problem === "consentChanged" && <Feedback tone="warning" description={j.consentChanged} />}
        <Column fillWidth gap="16">
          <Checkbox id="join-adult" checked={adult} onCheckedChange={setAdult} label={j.adult}
            error={askedConsent && !adult} errorMessage={askedConsent && !adult ? j.adultError : undefined} />
          <Checkbox id="join-health" checked={health} onCheckedChange={setHealth} label={fill(j.health, { coach })} description={j.healthNote}
            error={askedConsent && !health} errorMessage={askedConsent && !health ? fill(j.healthError, { coach }) : undefined} />
        </Column>
        <Column fillWidth gap="8" padding="16" radius="l" background="neutral-alpha-weak">
          <Checkbox id="join-ai" checked={ai} onCheckedChange={setAi} label={fill(j.ai, { coach })} description={j.aiNote} />
        </Column>
      </JoinStep>
    );

  return (
    <JoinStep step={3} title={fill(j.aboutTitle, { coach })} actions={
      <>
        {problem && <Feedback tone="danger" description={j[problem]} />}
        <Button fillWidth size="l" loading={sending} disabled={sending} onClick={send}>{sending ? j.joining : j.finish}</Button>
        <Button fillWidth variant="tertiary" disabled={sending} onClick={() => setStep(2)}>{j.back}</Button>
      </>
    }>
      <ProfileFields value={profile} onChange={setProfile} errors={{ name: askedAbout && !clean ? t.coaching.profile.nameError : undefined }} />
      <RacePicker value={race} onChange={setRace} error={askedAbout && !raceOk ? t.coaching.racePicker.error : undefined} />
    </JoinStep>
  );
}

/** The link can't be used: gone, the coach's own, or the runner already has a coach. */
export function JoinEnded({ kind }: { kind: "gone" | "own" | "hasCoach" }) {
  const { lang, t } = useI18n();
  const j = t.coaching.join;
  const m = j[kind];
  return (
    <Column fillWidth gap="16" style={{ maxWidth: 440 }}>
      <Heading as="h1" textVariant="heading-strong-xl" wrap="balance">{m.title}</Heading>
      <Text textVariant="body-default-l" onBackground="neutral-medium" wrap="pretty">{m.text}</Text>
      <Row gap="8" wrap>
        {kind === "hasCoach" && <Button href={localePath(lang, "/coach/settings/privacy")}>{j.hasCoach.settings}</Button>}
        <Button href={localePath(lang, kind === "own" ? "/coach/library" : "/")} variant="secondary">{kind === "own" ? t.coaching.menu.library : j.home}</Button>
      </Row>
    </Column>
  );
}

/** Step 1, before sign-in: who invites, what they'll see, and the way to sign in and come back. */
export function JoinSignIn({ coach, next, strava }: { coach: string; next: string; strava: boolean }) {
  const { lang, t } = useI18n();
  const j = t.coaching.join;
  const login = `${localePath(lang, "/login")}?next=${encodeURIComponent(next)}`;
  if (strava)
    return (
      <Column fillWidth gap="16" style={{ maxWidth: 440 }}>
        <Heading as="h1" textVariant="heading-strong-xl" wrap="balance">{j.strava.title}</Heading>
        <Text textVariant="body-default-l" onBackground="neutral-medium" wrap="pretty">{j.strava.text}</Text>
        <Row><Button href={login}>{j.strava.button}</Button></Row>
      </Column>
    );
  return (
    <JoinStep step={1} title={fill(j.invited, { coach })} actions={<Button fillWidth size="l" href={login}>{j.signIn}</Button>}>
      <Text textVariant="body-default-l" onBackground="neutral-medium" wrap="pretty">{j.intro}</Text>
      <CoachSees coach={coach} />
    </JoinStep>
  );
}
