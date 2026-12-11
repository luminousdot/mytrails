"use client";

import {
  Button,
  Checkbox,
  Drawer,
  Column,
  EmptyState,
  Icon,
  Input,
  PageTabs,
  Row,
  SegmentedControl,
  Select,
  Text,
  Tooltip,
} from "@once-ui-system/core";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { fill, plural } from "../i18n";
import { useI18n } from "../i18n/I18nProvider";
import { bucketKeys, countryName, formatDate, formatNumber, matches, seriesName, toDate } from "../lib/race-utils";
import type { Race, RaceFilters, RaceSeries } from "../lib/types";
import { RaceAgenda } from "./RaceAgenda";
import { RaceCards } from "./RaceCards";
import { RaceMonthList } from "./RaceMonthList";
import { RaceMap } from "./RaceMap";
import { SeasonStrip } from "./SeasonStrip";
import { FILTERS_ID } from "./HeaderSearch";
import { Summi } from "./Summi";

/** Races per page in the cards. */
const PAGE = 12;

export type View = "list" | "cards" | "map" | "calendar";

// Races-per-month strip, hidden for now; flip to bring it back.
const SHOW_SEASON_STRIP = false;

const VIEW_VALUES: View[] = ["list", "cards", "map", "calendar"];

/** Read the view from ?view= in the URL, falling back to "list". */
function viewFromParams(params: URLSearchParams): View {
  const v = params.get("view") as View | null;
  return v && VIEW_VALUES.includes(v) ? v : "list";
}

/** Build a URL for a given view, preserving all other params. */
function viewHref(pathname: string, params: URLSearchParams, view: View): string {
  const next = new URLSearchParams(params);
  if (view === "list") next.delete("view");
  else next.set("view", view);
  const qs = next.toString();
  return qs ? `${pathname}?${qs}` : pathname;
}

// Keep saveView exported so HomeSections "See all" can still jump to a view.
export function saveView(view: View) {
  const url = new URL(window.location.href);
  if (view === "list") url.searchParams.delete("view");
  else url.searchParams.set("view", view);
  window.history.replaceState(null, "", url);
  // Trigger a re-read in any component that calls viewFromParams on searchParams.
  window.dispatchEvent(new PopStateEvent("popstate"));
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
  const pathname = usePathname();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  // View lives in ?view= so it is shareable and back-button safe.
  const view = viewFromParams(params);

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

  type Place = "bar" | "phone" | "sheet";
  const search = (where: Place) => (
    <Input
      id={`race-search-${where}`}
      className="interactive-field"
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
      className="interactive-field"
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
      className="interactive-field"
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

  const viewTabDefs = [
    { value: "list" as View,     label: t.filters.list,     prefixIcon: "list"     },
    { value: "cards" as View,    label: t.filters.cards,    prefixIcon: "grid"     },
    { value: "calendar" as View, label: t.filters.calendar, prefixIcon: "calendar" },
    { value: "map" as View,      label: t.filters.map,      prefixIcon: "map"      },
  ] as const;

  /**
   * Desktop / tablet: PageTabs — each view has its own URL, shareable and
   * back-button safe. The clicked tab is selected immediately while the
   * transition renders.
   */
  const viewPageTabs = (
    <PageTabs
      aria-label={t.filters.view}
      look="segmented"
      size="s"
      pending={isPending}
      value={view}
      tabs={viewTabDefs.map((v) => ({
        value: v.value,
        href: viewHref(pathname, params, v.value),
        label: v.label,
        prefixIcon: v.prefixIcon,
      }))}
      onSelect={(tab, e) => {
        e.preventDefault();
        startTransition(() => router.replace(viewHref(pathname, params, tab.value as View), { scroll: false }));
      }}
    />
  );

  /** Phone: icons only — PageTabs would need labels and wrap. */
  const viewIconControl = (
    <SegmentedControl
      key={`view-${view}-icons`}
      sliding={false}
      fillWidth={false}
      aria-label={t.filters.view}
      value={view}
      onValueChange={(v) => {
        startTransition(() => router.replace(viewHref(pathname, params, v as View), { scroll: false }));
      }}
      buttons={viewTabDefs.map((v) => ({
        tone: "brand" as const,
        value: v.value,
        prefixIcon: v.prefixIcon,
        "aria-label": v.label,
        size: "m" as const,
      }))}
    />
  );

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

      {/* Phone sticky bar */}
      <Column
        className="sticky-filter-bar"
        hide
        s={{ hide: false }}
        position="sticky"
        zIndex={1}
        background="page"
        borderBottom
        gap="8"
        paddingY="8"
        paddingX="24"
        style={{ top: "var(--static-space-56)", marginInline: "calc(-1 * var(--static-space-24))" }}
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
              size="m"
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
        {/* Desktop / tablet: filters and PageTabs view switcher */}
        <Column gap="16" s={{ hide: true }}>
          <Row gap="12" vertical="center" wrap>
            <Row flex={1} minWidth="16rem">
              {search("bar")}
            </Row>
            <Row minWidth="14rem">{countrySelect("bar")}</Row>
            {series.length > 0 && <Row minWidth="12rem">{seriesSelect("bar")}</Row>}
            {itraCheckbox("bar")}
          </Row>
          <Row gap="12" vertical="center" horizontal="between">
            <Row flex={1} minWidth="0">
              {distanceControl(false)}
            </Row>
            {/* Desktop: PageTabs with labels */}
            <Row style={{ flexShrink: 0 }} m={{ hide: true }}>
              {viewPageTabs}
            </Row>
            {/* Tablet: icons only */}
            <Row style={{ flexShrink: 0 }} hide m={{ hide: false }}>
              {viewIconControl}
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
            {/* Phone: view icons beside the count */}
            <Row hide s={{ hide: false }}>
              {viewIconControl}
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
        <RaceMonthList races={shown} />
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
