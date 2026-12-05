"use client";

import {
  Button,
  Checkbox,
  Drawer,
  Column,
  EmptyState,
  Icon,
  Input,
  Row,
  SegmentedControl,
  Select,
  Text,
  Tooltip,
} from "@once-ui-system/core";
import { useSearchParams } from "next/navigation";
import { useMemo, useState, useSyncExternalStore } from "react";
import { fill, plural } from "../i18n";
import { useI18n } from "../i18n/I18nProvider";
import { bucketKeys, countryName, formatDate, formatNumber, matches, seriesName, toDate } from "../lib/race-utils";
import type { Race, RaceFilters, RaceSeries } from "../lib/types";
import { RaceAgenda } from "./RaceAgenda";
import { RaceCards } from "./RaceCards";
import { RaceList } from "./RaceList";
import { RaceMap } from "./RaceMap";
import { SeasonStrip } from "./SeasonStrip";
import { FILTERS_ID } from "./HeaderSearch";
import { Summi } from "./Summi";

/** Races per page in the cards. */
const PAGE = 12;

export type View = "list" | "cards" | "map" | "calendar";

// Races-per-month strip, hidden for now; flip to bring it back.
const SHOW_SEASON_STRIP = false;

const views: View[] = ["list", "cards", "map", "calendar"];
// Remembered per tab, so coming back from a race page lands on the same view.
const VIEW_KEY = "mytrails:view";

// Fallback for when storage is blocked (private windows), so the toggle still works.
let memoryView: View = "list";

function readView(): View {
  try {
    const saved = sessionStorage.getItem(VIEW_KEY) as View | null;
    if (saved && views.includes(saved)) return saved;
  } catch {}
  return memoryView;
}

function subscribeView(onChange: () => void) {
  window.addEventListener(VIEW_KEY, onChange);
  return () => window.removeEventListener(VIEW_KEY, onChange);
}

export function saveView(view: View) {
  memoryView = view;
  try {
    sessionStorage.setItem(VIEW_KEY, view);
  } catch {}
  window.dispatchEvent(new Event(VIEW_KEY));
}

const defaultFilters: RaceFilters = { country: "all", series: "all", distance: "all", itraOnly: false, search: "" };

type ExplorerProps = { races: Race[]; series: RaceSeries[] };

/**
 * Filters can arrive in the address: a race page links with ?series=wst, and
 * Ask Summi with ?country=, ?distance=, ?itra=1 and ?month=2027-04. A new address
 * starts the explorer over from it.
 */
export function RaceExplorer(props: ExplorerProps) {
  const params = useSearchParams();
  const resetKey = new URLSearchParams(params);
  resetKey.delete("country");
  return <Explorer key={resetKey.toString()} params={params} {...props} />;
}

function filtersFrom(params: URLSearchParams, races: Race[], series: RaceSeries[]): RaceFilters {
  const get = (k: string) => params.get(k) ?? "";
  const distance = get("distance") as RaceFilters["distance"];
  return {
    ...defaultFilters,
    series: series.some((s) => s.slug === get("series")) ? get("series") : "all",
    country: races.some((r) => r.country === get("country")) ? get("country") : "all",
    distance: (bucketKeys as string[]).includes(distance) ? distance : "all",
    itraOnly: get("itra") === "1",
  };
}

function Explorer({ races, series, params }: ExplorerProps & { params: URLSearchParams }) {
  const { lang, t } = useI18n();
  const view = useSyncExternalStore(subscribeView, readView, () => "list" as View);
  const [localFilters, setFilters] = useState<RaceFilters>(() => filtersFrom(params, races, series));
  const country = params.get("country");
  const filters = useMemo(() => ({
    ...localFilters, country: country && races.some((race) => race.country === country) ? country : "all",
  }), [localFilters, country, races]);
  function setCountry(value: string) {
    const url = new URL(window.location.href);
    if (value === "all") url.searchParams.delete("country");
    else url.searchParams.set("country", value);
    window.history.replaceState(null, "", url);
  }
  // ?month=2027-04 narrows to that month.
  const monthParam = /^(\d{4})-(\d{2})$/.exec(params.get("month") ?? "");
  const [month, setMonth] = useState<Date>(() => {
    if (monthParam) return new Date(Number(monthParam[1]), Number(monthParam[2]) - 1, 1);
    const first = races[0] ? toDate(races[0].date_start) : new Date();
    return new Date(first.getFullYear(), first.getMonth(), 1);
  });
  // A month picked in the season strip narrows the list, cards and map; the calendar just shows it.
  const [monthOnly, setMonthOnly] = useState(Boolean(monthParam));


  const countries = useMemo(
    () =>
      [...new Set(races.map((r) => r.country))]
        .map((c) => ({ value: c, label: `${countryName(c, lang)} (${races.filter((r) => r.country === c).length})` }))
        .sort((a, b) => a.label.localeCompare(b.label, lang)),
    [races, lang],
  );
  const matching = useMemo(() => races.filter((r) => matches(r, filters)), [races, filters]);
  const shown = useMemo(() => {
    if (!monthOnly || view === "calendar") return matching;
    return matching.filter((r) => {
      const d = toDate(r.date_start);
      return d.getFullYear() === month.getFullYear() && d.getMonth() === month.getMonth();
    });
  }, [matching, monthOnly, month, view]);
  // The cards start short; "Show more" adds a page. A new filter starts over.
  const pagingKey = JSON.stringify([filters, monthOnly, view]);
  const [paging, setPaging] = useState({ key: pagingKey, limit: PAGE });
  const limit = paging.key === pagingKey ? paging.limit : PAGE;
  const page = shown.slice(0, limit);
  const more =
    shown.length > limit ? (
      <Row fillWidth horizontal="center" paddingTop="8">
        <Button variant="secondary" onClick={() => setPaging({ key: pagingKey, limit: limit + PAGE })}>
          {fill(t.filters.showMore, { n: formatNumber(Math.min(PAGE, shown.length - limit), lang), total: formatNumber(shown.length, lang) })}
        </Button>
      </Row>
    ) : null;
  const filtered =
    monthOnly || filters.country !== "all" || filters.series !== "all" || filters.distance !== "all" || filters.itraOnly || filters.search !== "";
  const clearAll = () => {
    setCountry("all");
    setFilters(defaultFilters);
    setMonthOnly(false);
  };

  const set = (patch: Partial<RaceFilters>) => setFilters((f) => ({ ...f, ...patch }));
  const [sheetOpen, setSheetOpen] = useState(false);

  // Each control is rendered in the desktop bar and in the phone sheet, so ids carry where they live.
  type Place = "bar" | "phone" | "sheet";
  const search = (where: Place) => (
    <Input
      id={`race-search-${where}`}
      className="race-filter-field"
      focusRing
      label={t.filters.search}
      prefix={<Icon name="search" size="s" onBackground="neutral-weak" />}
      value={filters.search}
      onValueChange={(v) => set({ search: v })}
    />
  );
  const countrySelect = (where: Place) => (
    <Select
      id={`race-country-${where}`}
      className="race-filter-field"
      focusRing
      label={t.filters.country}
      searchable
      value={filters.country}
      onValueChange={(v) => setCountry(v as string)}
      options={[{ value: "all", label: t.filters.allCountries }, ...countries]}
    />
  );
  const seriesSelect = (where: Place) => (
    <Select
      id={`race-series-${where}`}
      className="race-filter-field"
      focusRing
      label={t.filters.series}
      value={filters.series}
      onValueChange={(v) => set({ series: v as string })}
      options={[
        { value: "all", label: t.filters.allSeries },
        ...series.map((s) => ({
          value: s.slug,
          label: seriesName(s.title).short,
          description: seriesName(s.title).long,
        })),
      ]}
    />
  );
  const itraCheckbox = (where: Place) => (
    <Row gap="4" vertical="center">
      <Checkbox
        id={`race-itra-${where}`}
        label={t.filters.itraOnly}
        checked={filters.itraOnly}
        onCheckedChange={(checked) => set({ itraOnly: checked })}
      />
      <Tooltip content={t.hints.itra} size="xs" />
    </Row>
  );
  const distanceControl = (wide: boolean) => (
    <SegmentedControl
      fillWidth={wide}
      // Without the sliding indicator, the selected option shows its own brand tone.
      sliding={false}
      semantics="radio"
      aria-label={t.filters.distance}
      value={filters.distance}
      onValueChange={(v) => set({ distance: v as RaceFilters["distance"] })}
      buttons={[
        { value: "all", label: t.filters.any, tone: "brand" as const },
        ...bucketKeys.map((b) => ({
          tone: "brand" as const,
          value: b,
          label: t.buckets[b].label,
          tooltip: t.buckets[b].range,
        })),
      ]}
    />
  );
  const views = [
    { value: "list", label: t.filters.list, icon: "list" },
    { value: "cards", label: t.filters.cards, icon: "grid" },
    { value: "map", label: t.filters.map, icon: "map" },
    { value: "calendar", label: t.filters.calendar, icon: "calendar" },
  ] as const;
  /** The view switch: labelled on wide screens, icons only on phones. */
  const viewControl = (iconsOnly: boolean) => (
    <SegmentedControl
      // The saved view is only known after hydration; remount so the indicator follows it.
      key={`view-${view}-${iconsOnly}`}
      sliding={false}
      fillWidth={false}
      compact={iconsOnly}
      aria-label={t.filters.view}
      value={view}
      onValueChange={(v) => saveView(v as View)}
      buttons={views.map((v) => ({
        tone: "brand" as const,
        value: v.value,
        prefixIcon: v.icon,
        ...(iconsOnly ? { "aria-label": v.label, size: "s" as const } : { label: v.label }),
      }))}
    />
  );
  // Filters in the sheet, counted on its button (search stays outside it).
  const activeFilters =
    Number(filters.country !== "all") + Number(filters.series !== "all") + Number(filters.distance !== "all") + Number(filters.itraOnly);



  return (
    <Column maxWidth="l" gap="32" s={{ gap: "16" }}>

      {SHOW_SEASON_STRIP && (
        <SeasonStrip
          races={matching}
          month={monthOnly || view === "calendar" ? month : null}
          onPick={(m) => {
            const same = monthOnly && m.getTime() === month.getTime();
            setMonth(m);
            setMonthOnly(!same);
          }}
        />
      )}

      {/* Phones: search, the filter sheet and the distance chips stay pinned under the top bar while the list scrolls. */}
      <Column
        hide
        s={{ hide: false }}
        position="sticky"
        zIndex={1}
        background="page"
        borderBottom
        gap="8"
        paddingY="8"
        paddingX="24"
        style={{ top: "67px" /* the top bar's height */, marginInline: "calc(-1 * var(--static-space-24))" }}
      >
        <Row gap="8" vertical="center">
          <Row flex={1} minWidth="0">
            {search("phone")}
          </Row>
          <Button
            size="l"
            variant={activeFilters ? "primary" : "secondary"}
            prefixIcon="filter"
            onClick={() => setSheetOpen(true)}
            aria-haspopup="dialog"
          >
            {activeFilters ? fill(t.filters.filtersCount, { n: activeFilters }) : t.filters.filters}
          </Button>
        </Row>
        <Row
          gap="8"
          overflowX="auto"
          role="radiogroup"
          aria-label={t.filters.distance}
          style={{ scrollbarWidth: "none", marginInline: "calc(-1 * var(--static-space-24))", paddingInline: "var(--static-space-24)" }}
        >
          {(["all", ...bucketKeys] as RaceFilters["distance"][]).map((b) => (
            <Button
              key={b}
              size="s"
              rounded
              role="radio"
              aria-checked={filters.distance === b}
              variant={filters.distance === b ? "primary" : "secondary"}
              onClick={() => set({ distance: b })}
              style={{ flexShrink: 0 }}
            >
              {b === "all" ? t.filters.anyDistance : t.buckets[b as (typeof bucketKeys)[number]].label}
            </Button>
          ))}
        </Row>
      </Column>

      <Column gap="16" id={FILTERS_ID}>
        {/* Desktop and tablet: every filter in view. */}
        <Column gap="16" s={{ hide: true }}>
          <Row gap="12" vertical="center" wrap>
            <Row flex={1} minWidth="16rem">
              {search("bar")}
            </Row>
            <Row minWidth="14rem">{countrySelect("bar")}</Row>
            {series.length > 0 && <Row minWidth="12rem">{seriesSelect("bar")}</Row>}
            {itraCheckbox("bar")}
          </Row>
          {/* One row: the distance switch scrolls before it ever pushes the views onto a line of their own. */}
          <Row gap="12" vertical="center" horizontal="between">
            <Row flex={1} minWidth="0">
              {distanceControl(false)}
            </Row>
            {/* Tablets: the view switch drops its labels so both switches keep one row. */}
            <Row style={{ flexShrink: 0 }} m={{ hide: true }}>
              {viewControl(false)}
            </Row>
            <Row style={{ flexShrink: 0 }} hide m={{ hide: false }}>
              {viewControl(true)}
            </Row>
          </Row>
        </Column>


        <Drawer
          open={sheetOpen}
          onClose={() => setSheetOpen(false)}
          side="bottom"
          title={t.filters.filters}
          footer={
            <Row gap="8" fillWidth horizontal="between">
              <Button variant="tertiary" onClick={clearAll} disabled={!filtered}>
                {t.filters.clearAll}
              </Button>
              <Button onClick={() => setSheetOpen(false)}>
                {plural(lang, shown.length, t.filters.show)}
              </Button>
            </Row>
          }
        >
          <Column gap="20" paddingBottom="8">
            {countrySelect("sheet")}
            {series.length > 0 && seriesSelect("sheet")}
            <Column gap="8">
              <Text textVariant="label-default-s" onBackground="neutral-weak">
                {t.filters.distance}
              </Text>
              {distanceControl(true)}
            </Column>
            {itraCheckbox("sheet")}
          </Column>
        </Drawer>

        <Row gap="8" vertical="center" horizontal="between">
          <Text textVariant="body-default-s" onBackground="neutral-weak" aria-live="polite" style={{ minWidth: 0 }}>
            {shown.length === races.length
              ? fill(t.filters.showingAll, { n: races.length })
              : fill(t.filters.showing, { shown: shown.length, total: races.length })}
            {monthOnly && view !== "calendar"
              ? fill(t.filters.inMonth, { month: formatDate(lang, month, { month: "long", year: "numeric" }) })
              : ""}
          </Text>
          <Row gap="8" vertical="center">
            {filtered && (
              <Button size="s" variant="tertiary" prefixIcon="close" onClick={clearAll}>
                {t.filters.clear}
              </Button>
            )}
            {/* Phones: the view switch sits beside the count, as icons. */}
            <Row hide s={{ hide: false }}>
              {viewControl(true)}
            </Row>
          </Row>
        </Row>
      </Column>

      {view === "calendar" ? (
        <RaceAgenda races={shown} date={month} onDateChange={setMonth} />
      ) : shown.length === 0 ? (
        <Column background="surface" border radius="l" padding="40">
          <EmptyState
            visual={<Summi size="l" mood="confused" />}
            title={t.filters.emptyTitle}
            description={t.filters.emptyText}
            action={
              <Button variant="secondary" onClick={clearAll}>
                {t.filters.showAllRaces}
              </Button>
            }
          />
        </Column>
      ) : view === "list" ? (
        // The table pages itself.
        <RaceList races={shown} />
      ) : view === "cards" ? (
        <>
          <RaceCards races={page} />
          {more}
        </>
      ) : (
        <RaceMap races={shown} />
      )}
    </Column>
  );
}
