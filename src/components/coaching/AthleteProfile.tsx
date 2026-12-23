"use client";

import { Avatar, Background, Button, Column, EmptyState, Grid, Heading, Icon, Row, StatTile, StatTiles, Text } from "@once-ui-system/core";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { fill, localePath, plural } from "../../i18n";
import { daysUntil } from "../../lib/coaching/assistant";
import { mainRace, type Planned, type Race } from "../../lib/coaching/days";
import type { Profile } from "../../lib/coaching/person";
import { dayText } from "./boardKit";
import { initials } from "./CoachShell";
import { Pill } from "./Pill";
import { RaceDialog } from "./RaceDialog";
import { useWords } from "./useWords";
import { WorkoutBars } from "./WorkoutBars";

type Props = {
  /** Null on the runner's own page. */
  id: string | null;
  /** The runner's own page: their coach's name, if anyone coaches them. */
  coach?: string | null;
  profile: Profile;
  races: (Race & { unlisted?: boolean })[];
  /** The last four weeks of the plan, up to today. */
  plan: Planned[];
  today: string;
  /** Null when nobody coaches them now. */
  since: string | null;
  demo: boolean;
  ai: boolean;
};

const FEED_STEP = 6;

/**
 * A runner as their coach sees them, and as they see themselves, laid out like Once UI's social profile: cover and
 * photo, key numbers, who they are on the left and the training feed on the right.
 * The runner keeps their answers up to date; the coach can add and change races.
 */
export function AthleteProfile({ id, coach, profile, races: startRaces, plan, today, since, demo, ai }: Props) {
  const { lang, c, total, climb } = useWords();
  const p = c.athleteProfile;
  const own = id === null;
  const s = c.runner.settings;
  const aiText = !own ? (ai ? p.aiOn : p.aiOff) : ai ? fill(s.aiOn, { coach: coach ?? "" }) : s.aiOff;
  const router = useRouter();
  const [races, setRaces] = useState(startRaces);
  const [racesOpen, setRacesOpen] = useState(false);
  const date = (day: string) => dayText(day, lang, { day: "numeric", month: "long", year: "numeric" });
  const main = mainRace(races);
  const ahead = main && main.day >= today ? main : null;
  const days = ahead ? daysUntil(ahead.day, today) : 0;
  const workouts = plan.filter((e) => e.kind === "workout" && e.workout);
  const items = workouts.flatMap((e) => e.workout!.items);

  return (
    <Column fillWidth gap="24">
      <Column fillWidth>
        <Column fillWidth height="160" radius="l" overflow="hidden" background="brand-alpha-weak" s={{ height: "104" }}>
          <Background position="absolute" top="0" left="0" fill pointerEvents="none" aria-hidden
            gradient={{ display: true, x: 20, y: 0, width: 120, height: 200, colorStart: "brand-alpha-strong", colorEnd: "static-transparent" }}
            lines={{ display: true, size: "16", thickness: 1, angle: 45, color: "brand-alpha-weak", opacity: 60 }} />
        </Column>
        <Row fillWidth gap="16" paddingX="24" vertical="end" horizontal="between" s={{ direction: "column", horizontal: "start", paddingX: "8" }}>
          <Row gap="20" vertical="end" minWidth={0} s={{ direction: "column", horizontal: "start", gap: "12" }}>
            {/* Two sizes: the large photo would fill half a phone's width. */}
            <Column fitWidth padding="4" radius="full" background="page" style={{ marginTop: "-3rem" }} s={{ hide: true }}>
              <Avatar size="xl" value={initials(profile.name)} aria-hidden />
            </Column>
            <Column hide s={{ hide: false }} fitWidth padding="4" radius="full" background="page" style={{ marginTop: "-2.5rem" }}>
              <Avatar size="l" value={initials(profile.name)} aria-hidden />
            </Column>
            <Column gap="4" minWidth={0} paddingBottom="4">
              <Row gap="8" vertical="center" wrap>
                <Heading as="h1" textVariant="heading-strong-xl">{profile.name}</Heading>
                {demo && <Pill size="s">{c.menu.demo}</Pill>}
              </Row>
              <Text textVariant="body-default-s" onBackground="neutral-medium">
                {!since ? s.noCoach : own ? `${coach} · ${fill(s.since, { date: date(since.slice(0, 10)) })}` : fill(p.since, { date: date(since.slice(0, 10)) })}
              </Text>
            </Column>
          </Row>
          <Button size="m" prefixIcon="calendar" href={localePath(lang, own ? "/coach/training" : `/coach/athletes/${encodeURIComponent(id)}`)}>{p.openCalendar}</Button>
        </Row>
      </Column>

      <StatTiles columns={4}>
        <StatTile background="neutral-alpha-weak" label={p.untilRace} value={ahead ? (days ? plural(lang, days, p.dayCount) : c.assistant.today) : "–"} hint={ahead?.name ?? c.menu.noRace} />
        <StatTile background="neutral-alpha-weak" label={p.time} value={workouts.length ? total(items) : "–"} hint={p.lastWeeks} />
        <StatTile background="neutral-alpha-weak" label={p.workouts} value={workouts.length} hint={p.lastWeeks} />
        <StatTile background="neutral-alpha-weak" label={p.weekHours} value={profile.hours ? c.profile.hoursOptions[profile.hours] : "–"} hint={own ? c.runner.hoursHint : p.weekHoursHint} />
      </StatTiles>

      <Grid columns="3" gap="16" m={{ columns: "1" }}>
        <Column gap="16" minWidth={0}>
          <Section id="about" title={own ? c.runner.about : p.about}>
            <Fact label={p.days}>
              {profile.days.length ? (
                <Row gap="4" wrap>{c.profile.dayNames.map((d, i) => profile.days.includes(i) && <Pill key={d} size="m">{d}</Pill>)}</Row>
              ) : <Text textVariant="body-default-m">{p.notGiven}</Text>}
            </Fact>
            <Fact label={p.injuries}>
              <Text textVariant="body-default-m" wrap="pretty" style={{ whiteSpace: "pre-line" }}>{profile.injuries.trim() || p.noInjuries}</Text>
            </Fact>
            {since && <Fact label={p.ai}><Text textVariant="body-default-m" wrap="pretty">{aiText}</Text></Fact>}
            <Text textVariant="body-default-s" onBackground="neutral-medium" wrap="pretty">{own ? s.accountText : p.answersText}</Text>
            {own && <Row><Button size="s" variant="secondary" prefixIcon="edit" href={localePath(lang, "/coach/settings")}>{c.runner.changeAnswers}</Button></Row>}
          </Section>

          <Section id="races" title={c.races.title}>
            {races.length ? (
              <Column as="ul" fillWidth gap="16" margin="0" padding="0" style={{ listStyle: "none" }}>
                {races.map((r) => (
                  <Row as="li" key={r.id} gap="12">
                    <Icon name="trophy" size="s" onBackground={r.main ? "brand-strong" : "neutral-medium"} />
                    <Column gap="4" minWidth={0}>
                      <Row gap="8" vertical="center" wrap>
                        <Text textVariant={r.main ? "label-strong-m" : "label-default-m"}>{r.name}</Text>
                        {r.main && <Pill size="s">{c.races.main}</Pill>}
                      </Row>
                      <Text textVariant="body-default-s" onBackground="neutral-medium" data-tabular>
                        {[date(r.day), r.km ? fill(p.km, { km: r.km.toLocaleString(lang) }) : "", r.climb ? fill(c.words.climb, { n: r.climb }) : ""]
                          .filter(Boolean).join(" · ")}
                      </Text>
                      {r.note && <Text textVariant="body-default-s" wrap="pretty">{r.note}</Text>}
                      {r.unlisted && <Text textVariant="body-default-s" onBackground="neutral-medium">{c.races.unlisted}</Text>}
                    </Column>
                  </Row>
                ))}
              </Column>
            ) : <Text textVariant="body-default-m" onBackground="neutral-medium">{c.races.empty}</Text>}
            <Row>
              <Button size="s" variant="secondary" prefixIcon={races.length ? "edit" : "plus"} onClick={() => setRacesOpen(true)}>
                {races.length ? p.changeRaces : c.races.add}
              </Button>
            </Row>
          </Section>
        </Column>

        <TrainingFeed plan={plan} today={today} time={(e) => [total(e.workout!.items), climb(e.workout!.items)].filter(Boolean).join(" · ")} />
      </Grid>
      {/* The side menu names the main race, so it reads again. */}
      <RaceDialog open={racesOpen} onClose={() => { setRacesOpen(false); router.refresh(); }}
        athleteId={id} runner={profile.name} races={races} onChange={setRaces} intro={own ? s.racesText : undefined} />
    </Column>
  );
}

/** What was planned and noted, newest first, one post each. */
function TrainingFeed({ plan, today, time }: { plan: Planned[]; today: string; time: (e: Planned) => string }) {
  const { lang, c, line } = useWords();
  const p = c.athleteProfile;
  const [shown, setShown] = useState(FEED_STEP);
  const posts = plan.filter((e) => e.workout || e.note).reverse();
  return (
    <Column as="section" aria-labelledby="feed" gap="12" minWidth={0} style={{ gridColumn: "span 2" }} m={{ style: { gridColumn: "auto" } }}>
      <Column gap="4" paddingTop="8">
        <Heading as="h2" id="feed" textVariant="heading-strong-m">{p.feed}</Heading>
        <Text textVariant="body-default-s" onBackground="neutral-medium">{p.feedText}</Text>
      </Column>
      {posts.length === 0 && <Column radius="l" padding="32" background="neutral-alpha-weak"><EmptyState icon="calendar" title={p.feedEmpty} /></Column>}
      {posts.slice(0, shown).map((e) => (
        <Row as="article" key={e.id} fillWidth gap="16" padding="20" radius="l" background="neutral-alpha-weak" s={{ padding: "16", gap: "12" }}>
          <Row center width="40" height="40" minWidth="40" radius="full" background="brand-alpha-weak">
            <Icon name={e.workout ? "shoe" : "message"} size="s" onBackground="brand-medium" />
          </Row>
          <Column flex={1} minWidth={0} gap="12">
            <Column gap="4">
              <Row fillWidth gap="8" horizontal="between" vertical="start">
                <Text textVariant="heading-strong-s" style={{ overflowWrap: "anywhere" }}>{e.workout?.name ?? (e.note!.title || p.note)}</Text>
                {e.workout && <Text textVariant="label-strong-m" align="right" data-tabular>{time(e)}</Text>}
              </Row>
              <Row gap="8" vertical="center" wrap>
                <Text textVariant="body-default-s" onBackground="neutral-medium">
                  {e.day === today ? c.board.todayShort : dayText(e.day, lang, { weekday: "long", day: "numeric", month: "long" })}
                </Text>
                {e.note?.private && <Pill size="s" prefixIcon="lock">{p.private}</Pill>}
                {e.status === "draft" && <Pill size="s">{p.draft}</Pill>}
              </Row>
            </Column>
            {e.workout && <WorkoutBars items={e.workout.items} />}
            {e.workout && <Text textVariant="body-default-s" onBackground="neutral-medium" data-tabular>{line(e.workout.items)}</Text>}
            {(e.workout?.notes || e.note?.text) && (
              <Text textVariant="body-default-m" wrap="pretty" style={{ whiteSpace: "pre-line" }}>{e.workout?.notes || e.note?.text}</Text>
            )}
          </Column>
        </Row>
      ))}
      {posts.length > shown && <Row horizontal="center"><Button variant="secondary" onClick={() => setShown(shown + FEED_STEP)}>{p.more}</Button></Row>}
    </Column>
  );
}

function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <Column as="section" aria-labelledby={id} fillWidth gap="20" background="neutral-alpha-weak" radius="l" padding="20" s={{ padding: "16" }}>
      <Heading as="h2" id={id} textVariant="heading-strong-m">{title}</Heading>
      {children}
    </Column>
  );
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <Column gap="4">
      <Text textVariant="label-default-s" onBackground="neutral-medium">{label}</Text>
      {children}
    </Column>
  );
}
