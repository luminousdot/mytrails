"use client";

import {
  Button,
  Column,
  Dialog,
  Feedback,
  Grid,
  Heading,
  Icon,
  IconButton,
  Input,
  NumberInput,
  Row,
  SegmentedControl,
  Select,
  Table,
  Tag,
  Text,
  useLayout,
} from "@once-ui-system/core";
import { useId, useState } from "react";
import { fill } from "../i18n";
import { useI18n } from "../i18n/I18nProvider";
import {
  BOTTLE_ML,
  DEFAULT_START,
  DUR_MAX,
  DUR_MIN,
  GEL_G,
  WT_MAX,
  WT_MIN,
  clamp,
  clockAt,
  conditionsFor,
  estimateHours,
  fmtTime,
  isTapered,
  lastHourRate,
  plan,
  taperStart,
  type Block,
  type Conditions,
  type Level,
} from "../lib/fuel";
import { setDistance, setMe, setOverride, useFuelState } from "../lib/fuel-store";
import { formatGain, formatKm, formatNumber } from "../lib/race-utils";
import type { Race } from "../lib/types";
import { Hint } from "./Hint";

const LEVELS: Level[] = ["fast", "steady", "relaxed"];
const CONDS: Conditions[] = ["cool", "moderate", "hot"];
const GUTS = [
  ["cautious", 60],
  ["moderate", 75],
  ["trained", 90],
] as const;

/**
 * The race fuel plan: hourly carbs, fluid and sodium for the picked distance,
 * from an estimated time on feet. Race data fills it in; the runner adjusts it,
 * and what they change is kept in this browser.
 */
export function FuelPlan({
  race,
  titleVariant = "display-strong-xs",
  distanceIndex,
  bare = false,
}: {
  race: Race;
  /** Follow a distance picked elsewhere on the page; the plan then has no picker of its own. */
  distanceIndex?: number;
  /** No card of its own, where it already sits in a panel. */
  bare?: boolean;
  /** Smaller where the plan sits under a page title, such as the race map's side panel. */
  titleVariant?: "display-strong-xs" | "heading-strong-s";
}) {
  const { lang, t } = useI18n();
  const { maxWidth } = useLayout();
  const phone = maxWidth("s");
  const f = t.fuel;
  const id = useId();
  const { me, races } = useFuelState();
  const [adjusting, setAdjusting] = useState(false);
  const [table, setTable] = useState(false);

  const distances = race.distances
    .map((d, i) => ({ ...d, i }))
    .filter((d) => d.distance_km && d.distance_km > 0);
  if (distances.length === 0) return null;

  const saved = races[race.slug] ?? {};
  const pick =
    (distanceIndex != null ? distances.find((d) => d.i === distanceIndex) : undefined) ??
    distances.find((d) => d.i === saved.dist) ??
    distances[0];
  const over = saved.byDist?.[pick.i] ?? {};

  const estimate = estimateHours(pick.distance_km!, pick.elevation_gain_m ?? 0, me.level);
  const dur = over.dur ?? estimate;
  const raceCond = conditionsFor(race.date_start, race.profile?.max_m);
  const cond = over.cond ?? raceCond;
  const raceStart = pick.start_time;
  const start = over.start ?? raceStart ?? DEFAULT_START;

  const input = { dur, wtKg: me.wtKg, cond, tol: me.tol, sweat: me.sweat };
  const { rates, blocks, totals } = plan(input);
  const tapered = isTapered(dur);
  const pastCutoff = pick.time_limit_hours != null && dur > pick.time_limit_hours;
  const n = (v: number, digits = 0) => formatNumber(v, lang, digits);

  const distanceLabel = (d: (typeof distances)[number]) =>
    [d.name, formatKm(d.distance_km, lang), d.elevation_gain_m ? formatGain(d.elevation_gain_m, lang) : null]
      .filter(Boolean)
      .join(" · ");

  const stepDur = (dir: number) =>
    setOverride(race.slug, pick.i, "dur", clamp(dur + dir * 0.25, DUR_MIN, DUR_MAX));

  // Legs between aid stations, timed by share of the distance: what to carry out of each stop.
  const stations = (pick.aid_stations ?? []).filter((a) => a.km > 0 && a.km < pick.distance_km!);
  const stops = [{ name: f.startRow, km: 0, n: undefined as number | undefined }, ...stations.map((a, i) => ({ name: a.name, km: a.km, n: i + 1 }))];
  const legs = stations.length
    ? stops.map((stop, i) => {
        const next = stops[i + 1]?.km ?? pick.distance_km!;
        const hours = (dur * (next - stop.km)) / pick.distance_km!;
        return {
          key: `${stop.km}`,
          n: stop.n,
          label: stop.name,
          km: stop.km,
          at: (dur * stop.km) / pick.distance_km!,
          fluid: Math.round((rates.fluidHr * hours) / 50) * 50,
          carb: Math.round((rates.carbHr * hours) / 5) * 5,
        };
      })
    : [];

  const metrics = [
    { label: f.carbs, value: `${rates.carbHr} g`, note: fill(f.gels, { n: n(Math.round((rates.carbHr / GEL_G) * 2) / 2, 1) }) },
    { label: f.fluid, value: `${n(rates.fluidHr)} ml`, note: fill(f.flasks, { n: n(rates.fluidHr / BOTTLE_ML, 1) }) },
    { label: f.sodium, value: `${n(rates.saltHr)} mg`, note: fill(f.conc, { n: n(rates.saltConc) }) },
  ];

  return (
    <Column
      as="section"
      aria-labelledby={`${id}-title`}
      background={bare ? undefined : "surface"}
      border={!bare}
      radius={bare ? undefined : "l"}
      padding={bare ? "16" : "20"}
      gap="20"
    >
      <Column gap="4">
        <Heading as="h2" id={`${id}-title`} textVariant={titleVariant}>
          {f.title}
        </Heading>
        <Text textVariant="body-default-s" onBackground="neutral-weak" wrap="pretty">
          {f.lead}
        </Text>
        {/* Picked elsewhere on the page: say which distance this is for. */}
        {distanceIndex != null && distances.length > 1 && (
          <Text textVariant="label-strong-s" onBackground="brand-medium">
            {distanceLabel(pick)}
          </Text>
        )}
      </Column>

      {distances.length > 1 && distanceIndex == null && (
        <Select
          id={`${id}-distance`}
          label={f.distance}
          value={String(pick.i)}
          options={distances.map((d) => ({ value: String(d.i), label: distanceLabel(d) }))}
          onValueChange={(v) => setDistance(race.slug, Number(v))}
        />
      )}

      <Column gap="8">
        <Row horizontal="between" vertical="center" gap="12">
          <Column gap="4">
            <Hint text={f.finishHint}>
              <Text textVariant="label-default-s" onBackground="neutral-weak">
                {f.finish}
              </Text>
            </Hint>
            <Row gap="8" vertical="center">
              <Text textVariant="display-strong-xs" data-tabular>
                {fmtTime(dur)}
              </Text>
              <Source mine={over.dur != null} onReset={() => setOverride(race.slug, pick.i, "dur", undefined)} />
            </Row>
          </Column>
          <Row gap="8">
            <IconButton size="l" icon="minus" variant="secondary" tooltip={f.less} disabled={dur <= DUR_MIN} onClick={() => stepDur(-1)} />
            <IconButton size="l" icon="plus" variant="secondary" tooltip={f.more} disabled={dur >= DUR_MAX} onClick={() => stepDur(1)} />
          </Row>
        </Row>
        {pastCutoff && <Feedback tone="warning" description={fill(f.overCutoff, { n: n(pick.time_limit_hours!, 1) })} />}
      </Column>

      <Column gap="12">
        <Text textVariant="label-strong-s">
          {tapered ? fill(f.perHourFirst, { time: fmtTime(taperStart(dur)) }) : f.perHour}
        </Text>
        <Grid columns="3" gap="8" aria-live="polite">
          {metrics.map((m) => (
            <Column key={m.label} gap="2" background="neutral-alpha-weak" radius="m" padding="12">
              <Text textVariant="label-default-s" onBackground="neutral-weak">
                {m.label}
              </Text>
              <Text textVariant="heading-strong-m" data-tabular>
                {m.value}
              </Text>
              <Text textVariant="body-default-xs" onBackground="neutral-medium">
                {m.note}
              </Text>
            </Column>
          ))}
        </Grid>
        {tapered && (
          <Text textVariant="body-default-s" onBackground="neutral-medium" wrap="pretty">
            {fill(f.taper, { n: lastHourRate(blocks) })}
          </Text>
        )}
      </Column>

      {legs.length > 0 && (
        <Column gap="8" borderTop paddingTop="16">
          <Column gap="2">
            <Text textVariant="label-strong-s">{f.atAid}</Text>
            <Text textVariant="body-default-xs" onBackground="neutral-weak" wrap="pretty">
              {f.atAidLead}
            </Text>
          </Column>
          <Column as="ol" gap="2" style={{ listStyle: "none", padding: 0, margin: 0 }}>
            {legs.map((leg) => (
              <Row as="li" key={leg.key} gap="12" vertical="center" paddingY="4">
                <Row
                  width="24"
                  height="24"
                  radius="full"
                  center
                  background={leg.n ? "brand-alpha-weak" : "neutral-alpha-weak"}
                  style={{ flexShrink: 0 }}
                >
                  <Text textVariant="label-strong-xs" onBackground={leg.n ? "brand-strong" : "neutral-medium"}>
                    {leg.n ?? <Icon name="flag" size="xs" />}
                  </Text>
                </Row>
                <Column flex={1} minWidth="0" gap="2">
                  <Text textVariant="label-strong-s" truncate>
                    {leg.label} <Text onBackground="neutral-weak">· {formatKm(leg.km, lang)}</Text>
                  </Text>
                  <Text textVariant="body-default-xs" onBackground="neutral-medium" data-tabular>
                    {fill(f.aidRow, { time: fmtTime(leg.at), fluid: n(leg.fluid), carb: n(leg.carb) })}
                  </Text>
                </Column>
              </Row>
            ))}
          </Column>
        </Column>
      )}

      <Column gap="4" borderTop paddingTop="16">
        <Text textVariant="label-default-s" onBackground="neutral-weak">
          {f.total}
        </Text>
        <Text textVariant="body-strong-s" data-tabular wrap="pretty">
          {fill(f.totalLine, {
            carb: n(totals.carb),
            fluid: n(totals.fluid / 1000, 1),
            salt: n(totals.salt / 1000, 1),
            kcal: n(totals.kcal),
          })}
        </Text>
      </Column>

      <Row gap="8" wrap>
        <Button
          variant="secondary"
          size="m"
          prefixIcon="settings"
          aria-expanded={adjusting}
          aria-controls={`${id}-adjust`}
          onClick={() => setAdjusting((v) => !v)}
        >
          {f.adjust}
        </Button>
        <Button variant="secondary" size="m" prefixIcon="table" onClick={() => setTable(true)}>
          {f.hourByHour}
        </Button>
      </Row>

      {adjusting && (
        <Column id={`${id}-adjust`} gap="20" borderTop paddingTop="20">
          <Field label={f.pace}>
            <SegmentedControl
              semantics="radio"
              aria-label={f.pace}
              value={me.level}
              onValueChange={(v) => setMe({ level: v as Level })}
              buttons={LEVELS.map((l) => ({ value: l, label: f.paces[l], size: "m" }))}
            />
          </Field>

          <Field
            label={f.conditions}
            hint={f.condsFrom}
            source={<Source mine={over.cond != null} onReset={() => setOverride(race.slug, pick.i, "cond", undefined)} />}
          >
            <SegmentedControl
              semantics="radio"
              aria-label={f.conditions}
              value={cond}
              onValueChange={(v) => setOverride(race.slug, pick.i, "cond", v as Conditions)}
              buttons={CONDS.map((c) => ({ value: c, label: f.conds[c], size: "m" }))}
            />
            <Text textVariant="body-default-xs" onBackground="neutral-weak">
              {f.condsHint[cond]}
            </Text>
          </Field>

          <Field label={f.gut}>
            <SegmentedControl
              semantics="radio"
              aria-label={f.gut}
              value={String(me.tol)}
              onValueChange={(v) => setMe({ tol: Number(v) })}
              buttons={GUTS.map(([k, g]) => ({ value: String(g), label: `${f.guts[k]} · ${g}`, size: "m" }))}
            />
          </Field>

          <Column gap="8">
            <Input
              id={`${id}-start`}
              type="time"
              label={f.start}
              value={start}
              onValueChange={(v) => setOverride(race.slug, pick.i, "start", v || undefined)}
            />
            {!raceStart && over.start == null && (
              <Text textVariant="body-default-xs" onBackground="neutral-weak">
                {f.startHint}
              </Text>
            )}
          </Column>

          <NumberInput
            id={`${id}-weight`}
            label={f.weight}
            value={me.wtKg}
            min={WT_MIN}
            max={WT_MAX}
            onValueChange={(v) => Number.isFinite(v) && setMe({ wtKg: clamp(v, WT_MIN, WT_MAX) })}
          />

          <Input
            id={`${id}-sweat`}
            type="number"
            inputMode="numeric"
            min={1}
            label={f.sweat}
            description={f.sweatHelp}
            value={me.sweat ?? ""}
            onValueChange={(v) => {
              const ml = parseInt(v, 10);
              setMe({ sweat: Number.isNaN(ml) || ml <= 0 ? null : ml });
            }}
          />

          <Text textVariant="body-default-xs" onBackground="neutral-weak" wrap="pretty">
            {f.saved}
          </Text>
        </Column>
      )}

      <Text textVariant="body-default-xs" onBackground="neutral-weak" wrap="pretty">
        {f.disclaimer}
      </Text>

      <Dialog
        open={table}
        onClose={() => setTable(false)}
        variant={phone ? "sheet" : "center"}
        title={fill(f.tableTitle, { name: distanceLabel(pick) })}
        description={`${fmtTime(dur)} · ${f.conds[cond]} · ${me.tol} g/h`}
        background="page"
      >
        <HourTable blocks={blocks} start={start} totals={totals} />
      </Dialog>
    </Column>
  );
}

function HourTable({
  blocks,
  start,
  totals,
}: {
  blocks: Block[];
  start: string;
  totals: ReturnType<typeof plan>["totals"];
}) {
  const { lang, t } = useI18n();
  const f = t.fuel;
  const n = (v: number, digits = 0) => formatNumber(v, lang, digits);
  type Row = { key: string; time: string; phase?: string; carb: string; fluid: string; salt: string; total?: boolean };
  const rows: Row[] = [
    ...blocks.map((b) => ({
      key: String(b.n),
      time: `${clockAt(start, b.n - 1)}–${clockAt(start, b.n - 1 + b.span)}`,
      phase: f.phases[b.phase],
      carb: `${b.carb} g`,
      fluid: `${n(b.fluid)} ml`,
      salt: `${n(b.salt)} mg`,
    })),
    {
      key: "total",
      time: f.total,
      carb: `${n(totals.carb)} g`,
      fluid: `${n(totals.fluid / 1000, 1)} L`,
      salt: `${n(totals.salt / 1000, 1)} g`,
      total: true,
    },
  ];
  return (
    <Table<Row>
      getRowId={(r) => r.key}
      rows={rows}
      columns={[
        {
          key: "time",
          header: f.time,
          cell: (r) => (
            <Column gap="2">
              <Text textVariant={r.total ? "label-strong-s" : "label-default-s"} data-tabular>
                {r.time}
              </Text>
              {r.phase && (
                <Text textVariant="body-default-xs" onBackground="neutral-weak">
                  {r.phase}
                </Text>
              )}
            </Column>
          ),
        },
        { key: "carb", header: f.carbs, align: "right", cell: (r) => <Cell row={r} value={r.carb} /> },
        { key: "fluid", header: f.fluid, align: "right", cell: (r) => <Cell row={r} value={r.fluid} /> },
        { key: "salt", header: f.sodium, align: "right", cell: (r) => <Cell row={r} value={r.salt} /> },
      ]}
    />
  );
}

function Cell({ row, value }: { row: { total?: boolean }; value: string }) {
  return (
    <Text textVariant={row.total ? "body-strong-s" : "body-default-s"} data-tabular>
      {value}
    </Text>
  );
}

/** "From the race" while the value is the race's, "Yours" with a reset once the runner changed it. */
function Source({ mine, onReset }: { mine: boolean; onReset: () => void }) {
  const { t } = useI18n();
  const f = t.fuel;
  if (!mine) return <Tag size="s" label={f.fromRace} />;
  return (
    <Row gap="4" vertical="center">
      <Tag size="s" tone="brand" label={f.yours} />
      <Button variant="tertiary" size="s" prefixIcon="undo" onClick={onReset}>
        {f.reset}
      </Button>
    </Row>
  );
}

function Field({
  label,
  hint,
  source,
  children,
}: {
  label: string;
  hint?: string;
  source?: React.ReactNode;
  children: React.ReactNode;
}) {
  const text = (
    <Text textVariant="label-default-s" onBackground="neutral-weak">
      {label}
    </Text>
  );
  return (
    <Column gap="8">
      <Row horizontal="between" vertical="center" gap="8" wrap>
        {hint ? <Hint text={hint}>{text}</Hint> : text}
        {source}
      </Row>
      {children}
    </Column>
  );
}
