"use client";

import { Button, Column, Feedback, Heading, Icon, Row, Text } from "@once-ui-system/core";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { Race } from "../../lib/coaching/days";
import { cleanProfile, type Profile } from "../../lib/coaching/person";
import { saveProfile } from "./api";
import { dayText } from "./boardKit";
import { ProfileFields } from "./ProfileFields";
import { RaceDialog } from "./RaceDialog";
import { useWords } from "./useWords";

/** The runner's own answers: name, hours, days, injuries, and their races. */
export function AccountSettings({ profile: start, races: startRaces }: { profile: Profile; races: (Race & { unlisted?: true })[] }) {
  const { lang, c } = useWords();
  const s = c.runner.settings;
  const router = useRouter();
  const [profile, setProfile] = useState(start);
  const [races, setRaces] = useState(startRaces);
  const [asked, setAsked] = useState(false);
  const [state, setState] = useState<"idle" | "saving" | "saved" | "failed">("idle");
  const [racesOpen, setRacesOpen] = useState(false);
  const clean = cleanProfile(profile);

  async function save() {
    setAsked(true);
    if (!clean || state === "saving") return;
    setState("saving");
    const r = await saveProfile(clean);
    setState(r.status === 200 ? "saved" : "failed");
  }

  return (
    <>
      <Column as="section" aria-labelledby="account" fillWidth gap="20" background="surface" radius="l" padding="24" s={{ padding: "16" }}>
        <Column gap="4">
          <Heading as="h1" id="account" textVariant="heading-strong-l">{s.accountTitle}</Heading>
          <Text textVariant="body-default-m" onBackground="neutral-medium" wrap="pretty">{s.accountText}</Text>
        </Column>
        <ProfileFields value={profile} onChange={(p) => { setProfile(p); if (state !== "saving") setState("idle"); }}
          errors={{ name: asked && !clean ? c.profile.nameError : undefined }} />
        <div aria-live="polite">
          {state === "saved" && <Feedback tone="success" description={s.saved} />}
          {state === "failed" && <Feedback tone="danger" description={s.failed} />}
        </div>
        <Row><Button loading={state === "saving"} disabled={state === "saving"} onClick={save}>{s.save}</Button></Row>
      </Column>

      <Column as="section" aria-labelledby="races" fillWidth gap="16" background="surface" radius="l" padding="24" s={{ padding: "16" }}>
        <Column gap="4">
          <Heading as="h2" id="races" textVariant="heading-strong-m">{s.races}</Heading>
          <Text textVariant="body-default-m" onBackground="neutral-medium" wrap="pretty">{s.racesText}</Text>
        </Column>
        {!races.length && <Text textVariant="body-default-m" onBackground="neutral-medium">{s.noRaces}</Text>}
        <Column as="ul" fillWidth gap="8" margin="0" padding="0" style={{ listStyle: "none" }}>
          {races.map((x) => (
            <Row as="li" key={x.id} gap="12" vertical="center">
              <Icon name="trophy" size="s" onBackground={x.main ? "brand-strong" : "neutral-medium"} />
              <Text textVariant={x.main ? "label-strong-m" : "label-default-m"}>{x.name}</Text>
              <Text textVariant="body-default-s" onBackground="neutral-medium">{dayText(x.day, lang, { day: "numeric", month: "long", year: "numeric" })}</Text>
            </Row>
          ))}
        </Column>
        <Row><Button variant="secondary" onClick={() => setRacesOpen(true)}>{s.changeRaces}</Button></Row>
      </Column>

      <RaceDialog open={racesOpen} onClose={() => { setRacesOpen(false); router.refresh(); }} athleteId={null} runner={profile.name}
        races={races} onChange={setRaces} intro={s.racesText} />
    </>
  );
}
