"use client";

import { Column, Feedback, Heading, IconButton, Row, Select, SmartLink, Tag, Text, Tooltip } from "@once-ui-system/core";
import { useMemo, useSyncExternalStore } from "react";
import { useToolState } from "../../lib/tool-state";
import { ToolWizard, WIZARD_START } from "./ToolWizard";
import { localePath, plural } from "../../i18n";
import { useI18n } from "../../i18n/I18nProvider";
import { formatDate, formatDates, formatKm, toDate } from "../../lib/race-utils";
import { daysBetween, otherRaceFit, seasonBlocks, type OtherRaceFit, type Phase } from "../../lib/trail-tools";
import type { Race } from "../../lib/types";
import { RacePicker } from "./ToolBits";

type Shade = "neutral-alpha-weak" | "brand-alpha-weak" | "brand-alpha-medium" | "accent-alpha-medium" | "brand-strong";

const PHASE_BG: Record<Phase, Shade> = {
  base: "neutral-alpha-weak",
  build: "brand-alpha-weak",
  peak: "brand-alpha-medium",
  taper: "accent-alpha-medium",
  race: "brand-strong",
  recover: "neutral-alpha-weak",
};

const FIT_TONE: Record<OtherRaceFit, "success" | "warning" | "neutral"> = {
  good: "success",
  "tune-up": "success",
  tight: "warning",
  clash: "warning",
  after: "neutral",
};

// Today, read on the client only: the page is prerendered, so the server has no "today" to share.
const START = { ...WIZARD_START, slug: "", dist: 0, others: [] as string[] };

const noop = () => () => {};
function useToday(): string | null {
  return useSyncExternalStore(
    noop,
    () => {
      const d = new Date();
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    },
    () => null,
  );
}

/** Goal race → training blocks counted back from race day, and how other races fit. */
export function SeasonPlanner({ races }: { races: Race[] }) {
  const { lang, t } = useI18n();
  const s = t.tools.season;
  const today = useToday();
  const st = t.tools.steps;
  const [state, set, reset] = useToolState("season", START);
  // Default goal: the first race at least three months away.
  const slug = state.slug || (races.find((r) => r.date_start >= addMonths(races[0]?.date_start, 3)) ?? races[0])?.slug || "";
  const dist = state.dist;
  const others = state.others;
  const setOthers = (fn: (o: string[]) => string[]) => set((x) => ({ others: fn(x.others) }));

  const goal = races.find((r) => r.slug === slug);
  const km = goal?.distances[dist]?.distance_km ?? 0;
  const blocks = useMemo(
    () => (goal && today && goal.date_start > today ? seasonBlocks(today, goal.date_start, km) : null),
    [goal, today, km],
  );

  const span = blocks ? daysBetween(blocks[0].start, blocks[blocks.length - 1].end) + 1 : 1;
  const pos = (date: string) => (blocks ? (daysBetween(blocks[0].start, date) / span) * 100 : 0);
  const added = others.map((x) => races.find((r) => r.slug === x)).filter((r): r is Race => Boolean(r));
  const choices = races.filter((r) => r.slug !== slug && !others.includes(r.slug));
  const short = (iso: string) => formatDate(lang, toDate(iso), { day: "numeric", month: "short" });

  const othersList = (withFit: boolean) =>
    added.length === 0 ? (
      <Text textVariant="body-default-s" onBackground="neutral-weak">{s.noOthers}</Text>
    ) : (
      <Column as="ol" gap="2" radius="l" overflow="hidden" fillWidth>
        {added.map((r, i) => {
          const fit = withFit && blocks && goal ? otherRaceFit(blocks, r.date_start, r.distances[0]?.distance_km ?? 0, goal.date_start) : null;
          return (
            <Row as="li" key={r.slug} background={withFit ? "surface" : "neutral-alpha-weak"} paddingX="20" paddingY="12" gap="12" vertical="center" s={{ paddingX: "16" }}>
              <Row width="20" height="20" radius="full" solid="accent-strong" center style={{ flexShrink: 0 }}>
                <Text textVariant="label-strong-xs" onSolid="accent-strong">{i + 1}</Text>
              </Row>
              <Column flex={1} minWidth="0" gap="2">
                <SmartLink href={localePath(lang, `/races/${r.slug}`)}>
                  <Text textVariant="label-strong-m" onBackground="neutral-strong">{r.name}</Text>
                </SmartLink>
                <Text textVariant="body-default-s" onBackground="neutral-weak">
                  {formatDates(r, lang, false, true)} · {formatKm(r.distances[0]?.distance_km, lang)}
                </Text>
              </Column>
              {fit && <Tag size="m" tone={FIT_TONE[fit]}>{s.fit[fit]}</Tag>}
              {!withFit && (
                <IconButton icon="close" variant="ghost" size="s" aria-label={t.common.remove} tooltip={t.common.remove}
                  onClick={() => setOthers((o) => o.filter((y) => y !== r.slug))} />
              )}
            </Row>
          );
        })}
      </Column>
    );

  const results = (
    <Column gap="32" fillWidth>
      {goal && today && !blocks && <Feedback tone="warning" description={s.past} />}
      {goal && blocks && (
        <Column gap="16" fillWidth>
          <Row gap="12" vertical="baseline" wrap>
            <Heading as="h2" textVariant="heading-strong-l">{goal.name}</Heading>
            <Text textVariant="body-default-m" onBackground="neutral-medium">
              {formatDates(goal, lang, false, true)} · {formatKm(km, lang)} ·{" "}
              {plural(lang, Math.max(0, Math.floor(daysBetween(today!, goal.date_start) / 7)), s.weeksTo)}
            </Text>
          </Row>

          {/* The season as one bar: each block as wide as its days, other races pinned on top. */}
          <Column fillWidth gap="8" paddingTop="24" position="relative">
            <Row fillWidth height="56" radius="m" overflow="hidden" gap="2">
              {blocks.map((b) => {
                const days = daysBetween(b.start, b.end) + 1;
                return (
                  <Column
                      key={b.phase}
                      title={`${s.phases[b.phase]} · ${short(b.start)} – ${short(b.end)}`}
                      background={b.phase === "race" ? undefined : PHASE_BG[b.phase]}
                      solid={b.phase === "race" ? "brand-strong" : undefined}
                      paddingX="8"
                      vertical="center"
                      fillHeight
                      minWidth={b.phase === "race" ? "8" : undefined}
                      style={{ flex: `${Math.max(days, 2)} 1 0` }}
                    >
                      {b.phase !== "race" && days >= 10 && (
                        <Text textVariant="label-strong-s" onBackground="neutral-strong" truncate>{s.phases[b.phase]}</Text>
                      )}
                    </Column>
                );
              })}
            </Row>
            {added.map((r, i) => {
              const left = pos(r.date_start);
              if (left < 0 || left > 100) return null;
              return (
                <Row key={r.slug} position="absolute" top="0" style={{ left: `${left}%`, transform: "translateX(-50%)" }}>
                  <Tooltip content={`${r.name} · ${short(r.date_start)}`}>
                    <Row width="20" height="20" radius="full" solid="accent-strong" center>
                      <Text textVariant="label-strong-xs" onSolid="accent-strong">{i + 1}</Text>
                    </Row>
                  </Tooltip>
                </Row>
              );
            })}
            <Row fillWidth horizontal="between">
              <Text textVariant="body-default-xs" onBackground="neutral-medium">{short(blocks[0].start)}</Text>
              <Text textVariant="body-default-xs" onBackground="neutral-medium">{short(blocks[blocks.length - 1].end)}</Text>
            </Row>
          </Column>

          <Column as="ol" gap="2" radius="l" overflow="hidden" fillWidth>
            {blocks.map((b) => (
              <Row as="li" key={b.phase} background="surface" paddingX="20" paddingY="16" gap="16" vertical="center" s={{ paddingX: "16" }}>
                <Row width="12" height="12" radius="full" background={b.phase === "race" ? undefined : PHASE_BG[b.phase]}
                  solid={b.phase === "race" ? "brand-strong" : undefined} style={{ flexShrink: 0 }} />
                <Column flex={1} minWidth="0" gap="2">
                  <Row gap="8" vertical="baseline" wrap>
                    <Text textVariant="label-strong-m" onBackground="neutral-strong">{s.phases[b.phase]}</Text>
                    <Text textVariant="body-default-s" onBackground="neutral-weak">
                      {b.phase === "race" ? short(b.start) : `${short(b.start)} – ${short(b.end)} · ${plural(lang, Math.round(b.weeks), s.weeks)}`}
                    </Text>
                  </Row>
                  <Text textVariant="body-default-s" onBackground="neutral-medium" wrap="pretty">{s.phaseText[b.phase]}</Text>
                </Column>
              </Row>
            ))}
          </Column>
        </Column>
      )}

      {goal && blocks && added.length > 0 && (
        <Column gap="12" fillWidth>
          <Heading as="h2" textVariant="heading-strong-l">{s.others}</Heading>
          {othersList(true)}
        </Column>
      )}
    </Column>
  );

  return (
    <ToolWizard
      id="season"
      position={state}
      setPosition={set}
      onRestart={reset}
      input={{ tool: "season", slug, dist, others }}
      results={results}
      steps={[
        {
          title: st.goal,
          hint: st.goalHint,
          ready: Boolean(goal),
          content: (
            <RacePicker id="season" races={races} slug={slug} dist={dist} allowCustom={false}
              onChange={(x, i) => set((v) => ({ slug: x, dist: i, others: v.others.filter((y) => y !== x) }))} />
          ),
        },
        {
          title: st.others,
          hint: st.othersHint,
          content: (
            <>
              {othersList(false)}
              <Column maxWidth="32rem">
                <Select
                  id="season-add"
                  className="interactive-field"
                  focusRing
                  searchable
                  label={s.add}
                  value=""
                  options={choices.map((r) => ({ value: r.slug, label: r.name, description: `${formatDates(r, lang, false, true)} · ${formatKm(r.distances[0]?.distance_km, lang)}` }))}
                  onValueChange={(v) => v && setOthers((o) => [...o, v as string].sort((a, b) => dateOf(races, a).localeCompare(dateOf(races, b))))}
                />
              </Column>
            </>
          ),
        },
      ]}
    />
  );
}

function dateOf(races: Race[], slug: string) {
  return races.find((r) => r.slug === slug)?.date_start ?? "";
}

function addMonths(iso: string | undefined, n: number): string {
  if (!iso) return "";
  const d = toDate(iso);
  d.setMonth(d.getMonth() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
