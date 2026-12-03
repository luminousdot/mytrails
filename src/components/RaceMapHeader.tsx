"use client";

import {
  Breadcrumbs,
  Button,
  Column,
  IconButton,
  Logo,
  ProgressBar,
  Row,
  SegmentedControl,
  SmartLink,
  Text,
  ThemeSwitcher,
  VisuallyHidden,
} from "@once-ui-system/core";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState, type ReactNode } from "react";
import { fill, localePath, locales, switchLocale, type Locale } from "../i18n";
import { useI18n } from "../i18n/I18nProvider";
import { seriesName } from "../lib/race-utils";
import type { Race } from "../lib/types";
import { app } from "../resources/app";
import { openAskSummi } from "./AskSummi";
import { HeaderSearch } from "./HeaderSearch";
import { Summi } from "./Summi";

/** Who is looking. There are no accounts yet, so the mock reads ?as=organizer. */
type Viewer = "runner" | "organizer";

// Shared with RaceMapLayout so the panels start under the islands and line up with them.
export const PANEL_WIDTH = "22rem";
export const ISLAND_HEIGHT = "3.5rem";

/**
 * The race map's header: three floating islands instead of a bar. The left one
 * sits over the race panel, the right one over the planning panel, and its
 * actions depend on who is looking.
 */
export function RaceMapHeader({ race, sampleAid }: { race: Race; sampleAid: boolean }) {
  const { lang, t } = useI18n();
  const h = t.raceHeader;
  const pathname = usePathname();
  const router = useRouter();
  const params = useSearchParams();
  const viewer: Viewer = params.get("as") === "organizer" ? "organizer" : "runner";
  const series = race.series?.[0];

  return (
    <>
      <VisuallyHidden as="a" href="#main" focusable>
        {t.nav.skip}
      </VisuallyHidden>

      {/* Left: the brand, the width of the race panel. */}
      <Island side="left">
        <Logo
          icon={{ light: "/brand/mark-compact-light.svg", dark: "/brand/mark-compact-dark.svg" }}
          text={app.name}
          href={localePath(lang, "/")}
          style={{ "--font-weight-heading-strong": 700, letterSpacing: "-0.03em" } as React.CSSProperties}
        />
        <Row gap="4" vertical="center">
          <SegmentedControl
            fillWidth={false}
            compact
            sliding={false}
            semantics="radio"
            aria-label={t.nav.language}
            value={lang}
            onValueChange={(v) => router.push(switchLocale(pathname, v as Locale) + (viewer === "organizer" ? "?as=organizer" : ""))}
            buttons={locales.map((l) => ({ value: l, label: l.toUpperCase(), tone: "brand" as const }))}
          />
          <ThemeSwitcher
            collapsed
            labels={{ system: t.nav.themeSystem, light: t.nav.themeLight, dark: t.nav.themeDark }}
          />
        </Row>
      </Island>

      {/* Middle: where this page sits, the same for everyone. */}
      <Row
        position="absolute"
        top="16"
        zIndex={3}
        height={ISLAND_HEIGHT}
        paddingX="16"
        gap="12"
        vertical="center"
        background="surface"
        border
        radius="l"
        shadow="l"
        style={{ left: `calc(${PANEL_WIDTH} + 2rem)`, right: `calc(${PANEL_WIDTH} + 2rem)` }}
        m={{ hide: true }}
      >
        <Row flex={1} minWidth="0">
          <Breadcrumbs
            aria-label={h.breadcrumbs}
            items={[
              { label: t.common.allRaces, href: localePath(lang, "/") },
              ...(series ? [{ label: seriesName(series.title).short, href: localePath(lang, `/series/${series.slug}`) }] : []),
              { label: race.name },
            ]}
          />
        </Row>
        <HeaderSearch />
      </Row>

      {/* Right: what this viewer can do here, the width of the planning panel. */}
      <Island side="right">
        {viewer === "organizer" ? (
          <OrganizerActions race={race} sampleAid={sampleAid} />
        ) : (
          <RunnerActions race={race} />
        )}
      </Island>
    </>
  );
}

function Island({ side, children }: { side: "left" | "right"; children: ReactNode }) {
  return (
    <Row
      position="absolute"
      top="16"
      left={side === "left" ? "16" : undefined}
      right={side === "right" ? "16" : undefined}
      zIndex={3}
      width={PANEL_WIDTH}
      height={ISLAND_HEIGHT}
      paddingLeft={side === "left" ? "20" : "8"}
      paddingRight="8"
      gap="8"
      vertical="center"
      horizontal="between"
      background="surface"
      border
      radius="l"
      shadow="l"
    >
      {children}
    </Row>
  );
}

/** Runner: sign up first; save, share and Sami next to it. */
function RunnerActions({ race }: { race: Race }) {
  const { lang, t } = useI18n();
  const h = t.raceHeader;
  const [saved, setSaved] = useState(false);
  const [copied, setCopied] = useState(false);
  const signUp = race.registration_url ?? race.website;

  const share = async () => {
    const url = window.location.href.split("?")[0];
    if (navigator.share) {
      try {
        await navigator.share({ title: race.name, url });
      } catch {}
      return;
    }
    await navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <>
      <Row gap="4" vertical="center">
        <IconButton
          variant={saved ? "primary" : "tertiary"}
          size="m"
          icon="bookmark"
          tooltip={saved ? h.saved : h.save}
          tooltipPosition="bottom"
          aria-label={saved ? h.saved : h.save}
          aria-pressed={saved}
          onClick={() => setSaved((v) => !v)}
        />
        <IconButton
          variant="tertiary"
          size="m"
          icon="link"
          tooltip={copied ? h.copied : h.share}
          tooltipPosition="bottom"
          aria-label={h.share}
          onClick={share}
        />
        <IconButton
          variant="tertiary"
          size="m"
          tooltip={t.summi.ask}
          tooltipPosition="bottom"
          aria-label={t.summi.ask}
          aria-haspopup="dialog"
          onClick={openAskSummi}
        >
          <Summi size={24} mood="happy" shadow={false} aria-label="" />
        </IconButton>
      </Row>
      <Row gap="8" vertical="center">
        {!race.organizer && (
          <SmartLink href={localePath(lang, `/organizers/claim/${race.slug}`)} style={{ whiteSpace: "nowrap" }}>
            <Text textVariant="label-default-s" onBackground="neutral-weak">
              {h.claim}
            </Text>
          </SmartLink>
        )}
        {signUp && (
          <Button size="m" suffixIcon="arrowUpRight" href={signUp}>
            {h.signUp}
          </Button>
        )}
      </Row>
    </>
  );
}

/** Organiser of this race: what's missing, how to add it, and the runner's view. */
function OrganizerActions({ race, sampleAid }: { race: Race; sampleAid: boolean }) {
  const { lang, t } = useI18n();
  const h = t.raceHeader;
  const checks = completeness(race, sampleAid);
  const done = checks.filter((c) => c.ok).length;
  const percent = Math.round((done / checks.length) * 100);
  const missing = checks.filter((c) => !c.ok).map((c) => h.fields[c.key]);
  const edit = localePath(lang, `/organizers/claim/${race.slug}`);

  return (
    <>
      <Column flex={1} minWidth="0" gap="4" paddingLeft="8">
        <Text textVariant="label-strong-xs" onBackground="neutral-strong" truncate>
          {fill(h.complete, { n: percent })}
        </Text>
        <ProgressBar
          value={percent}
          size="s"
          showLabel={false}
          barBackground="brand-strong"
          aria-label={fill(h.complete, { n: percent })}
          title={missing.length ? fill(h.missing, { list: missing.join(", ") }) : undefined}
        />
      </Column>
      <Row gap="4" vertical="center">
        <IconButton
          variant="tertiary"
          size="m"
          icon="eye"
          tooltip={h.viewAsRunner}
          tooltipPosition="bottom"
          aria-label={h.viewAsRunner}
          href={localePath(lang, `/races/${race.slug}/map`)}
        />
        <IconButton
          variant="secondary"
          size="m"
          icon="plus"
          tooltip={h.addData}
          tooltipPosition="bottom"
          aria-label={h.addData}
          href={edit}
        />
        <Button size="m" prefixIcon="edit" href={edit}>
          {h.edit}
        </Button>
      </Row>
    </>
  );
}

type FieldKey = "gpx" | "aid" | "start" | "photo" | "description" | "signUp" | "limits";

/** What an organiser can still add to the page. Sample aid stations don't count. */
function completeness(race: Race, sampleAid: boolean): { key: FieldKey; ok: boolean }[] {
  const ds = race.distances;
  return [
    { key: "gpx", ok: Boolean(race.profile) },
    { key: "aid", ok: !sampleAid && ds.some((d) => d.aid_stations?.length) },
    { key: "start", ok: ds.some((d) => d.start_time) },
    { key: "photo", ok: Boolean(race.cover || race.photos?.length) },
    { key: "description", ok: Boolean(race.description) },
    { key: "signUp", ok: Boolean(race.registration_url) },
    { key: "limits", ok: ds.length > 0 && ds.every((d) => d.time_limit_hours) },
  ];
}
