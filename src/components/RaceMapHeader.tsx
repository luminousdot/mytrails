"use client";

import {
  Avatar,
  Breadcrumbs,
  Dropdown,
  Icon,
  Line,
  Option,
  Button,
  Column,
  IconButton,
  Logo,
  ProgressBar,
  Row,
  SegmentedControl,
  Text,
  ThemeSwitcher,
  VisuallyHidden,
} from "@once-ui-system/core";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { fill, localePath, locales, switchLocale, type Locale } from "../i18n";
import { useI18n } from "../i18n/I18nProvider";
import { seriesName } from "../lib/race-utils";
import type { Race } from "../lib/types";
import { app } from "../resources/app";
import { HeaderSearch } from "./HeaderSearch";

/** Who is looking. There are no accounts yet, so the mock reads ?as=organizer. */
type Viewer = "runner" | "organizer";

// Shared with RaceMapLayout so the panels start under the islands and line up with them.
export const PANEL_WIDTH = "22rem";
export const ISLAND_HEIGHT = "3.5rem";

/**
 * The race map's header: one bar floating over the map. The brand sits over the
 * race panel, the breadcrumbs start over the map, and the actions on the right
 * depend on who is looking.
 */
export function RaceMapHeader({ race }: { race: Race }) {
  const { lang, t } = useI18n();
  const h = t.raceHeader;
  const pathname = usePathname();
  const router = useRouter();
  const params = useSearchParams();
  const viewer: Viewer = params.get("as") === "organizer" ? "organizer" : "runner";
  const series = race.series?.[0];

  return (
    <Row
      as="header"
      position="absolute"
      top="16"
      left="16"
      right="16"
      zIndex={3}
      height={ISLAND_HEIGHT}
      vertical="center"
      background="surface"
      border
      radius="l"
      shadow="l"
    >
      <VisuallyHidden as="a" href="#main" focusable>
        {t.nav.skip}
      </VisuallyHidden>

      {/* Over the race panel: the brand. Its width puts the breadcrumbs over the map's left edge. */}
      <Row
        vertical="center"
        horizontal="between"
        paddingLeft="20"
        paddingRight="16"
        style={{ width: `calc(${PANEL_WIDTH} + 1rem)`, flexShrink: 0 }}
      >
        <Logo
          icon={{ light: "/brand/mark-compact-light.svg", dark: "/brand/mark-compact-dark.svg" }}
          text={app.name}
          href={localePath(lang, "/")}
          style={{ "--font-weight-heading-strong": 700, letterSpacing: "-0.03em" } as React.CSSProperties}
        />
      </Row>

      {/* Where this page sits, the same for everyone. */}
      <Row flex={1} minWidth="0" gap="8" vertical="center" paddingRight="8">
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

      {/* What this viewer can do here, then language, theme and their account, as on other pages. */}
      <Row gap="8" vertical="center" paddingRight="8" style={{ flexShrink: 0 }}>
        {viewer === "organizer" ? <OrganizerActions race={race} /> : <RunnerActions race={race} />}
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
        <AccountMenu viewer={viewer} />
      </Row>
    </Row>
  );
}

/**
 * The account menu. There are no accounts yet; for now it only holds the
 * superadmin's switch between the runner's and the organiser's view.
 */
function AccountMenu({ viewer }: { viewer: Viewer }) {
  const { t, lang } = useI18n();
  const h = t.raceHeader;
  const pathname = usePathname();
  const router = useRouter();
  const view = (next: string) =>
    next === "theme" ? router.push(localePath(lang, "/theme")) : router.replace(next === "organizer" ? `${pathname}?as=organizer` : pathname, { scroll: false });
  return (
    <Dropdown
      placement="bottom-end"
      minWidth={224}
      selectedOption={viewer}
      onSelect={view}
      trigger={
        <IconButton variant="ghost" size="l" aria-label={h.account} tooltip={h.account} tooltipPosition="bottom">
          <Avatar size="m" empty aria-hidden />
        </IconButton>
      }
    >
      <Column padding="4" gap="2">
        <Column paddingX="12" paddingTop="8" paddingBottom="4" gap="2">
          <Text textVariant="label-strong-s">{h.superadmin}</Text>
          <Text textVariant="body-default-xs" onBackground="neutral-weak">
            {h.viewAs}
          </Text>
        </Column>
        <Option value="runner" label={h.asRunner} prefix={<Icon name="person" size="s" />} selected={viewer === "runner"} />
        <Option value="organizer" label={h.asOrganizer} prefix={<Icon name="flag" size="s" />} selected={viewer === "organizer"} />
        <Line marginY="4" />
        <Option value="theme" label={t.themeLab.title} prefix={<Icon name="swatch" size="s" />} />
      </Column>
    </Dropdown>
  );
}

/** Runner: sign up. */
function RunnerActions({ race }: { race: Race }) {
  const { t } = useI18n();
  const h = t.raceHeader;
  const signUp = race.registration_url ?? race.website;
  return (
    <>
      {signUp && (
        <Button size="m" suffixIcon="arrowUpRight" href={signUp}>
          {h.signUp}
        </Button>
      )}
    </>
  );
}

/** Save and share, for the race panel. Saving only lasts the visit until there are accounts. */
export function SaveShare({ race }: { race: Race }) {
  const { t } = useI18n();
  const h = t.raceHeader;
  const [saved, setSaved] = useState(false);
  const [copied, setCopied] = useState(false);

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
    <Row gap="4" vertical="center">
      <IconButton
        variant={saved ? "primary" : "secondary"}
        size="m"
        icon="bookmark"
        tooltip={saved ? h.saved : h.save}
        aria-label={saved ? h.saved : h.save}
        aria-pressed={saved}
        onClick={() => setSaved((v) => !v)}
      />
      <IconButton
        variant="secondary"
        size="m"
        icon="link"
        tooltip={copied ? h.copied : h.share}
        aria-label={h.share}
        onClick={share}
      />
    </Row>
  );
}

/** Organiser: claim the page while it's unclaimed, edit it once it's theirs, and see it as a runner does. */
function OrganizerActions({ race }: { race: Race }) {
  const { lang, t } = useI18n();
  const h = t.raceHeader;
  const edit = localePath(lang, `/organizers/claim/${race.slug}`);
  return (
    <>
      <IconButton
        variant="tertiary"
        size="m"
        icon="eye"
        tooltip={h.viewAsRunner}
        tooltipPosition="bottom"
        aria-label={h.viewAsRunner}
        href={localePath(lang, `/races/${race.slug}/map`)}
      />
      {race.organizer ? (
        <Button size="m" prefixIcon="edit" href={edit}>
          {h.edit}
        </Button>
      ) : (
        <Button size="m" prefixIcon="flag" href={edit}>
          {h.claimButton}
        </Button>
      )}
    </>
  );
}

/**
 * For the organiser, in the race panel: how complete the page is, what's
 * missing, and a way to fill it in. Runners don't see it.
 */
export function PageCompleteness({ race, sampleAid }: { race: Race; sampleAid: boolean }) {
  const { lang, t } = useI18n();
  const h = t.raceHeader;
  const params = useSearchParams();
  if (params.get("as") !== "organizer") return null;
  const checks = completeness(race, sampleAid);
  const percent = Math.round((checks.filter((c) => c.ok).length / checks.length) * 100);
  const missing = checks.filter((c) => !c.ok);
  return (
    <Column gap="12" padding="16" radius="l" background="brand-alpha-weak">
      <Column gap="8">
        <Row horizontal="between" vertical="center">
          <Text textVariant="label-strong-s">{fill(h.complete, { n: percent })}</Text>
          <Text textVariant="body-default-xs" onBackground="neutral-weak">
            {h.onlyYou}
          </Text>
        </Row>
        <ProgressBar value={percent} size="s" showLabel={false} barBackground="brand-strong" aria-label={fill(h.complete, { n: percent })} />
      </Column>
      {missing.length > 0 && (
        <Text textVariant="body-default-s" onBackground="neutral-medium" wrap="pretty">
          {fill(h.missing, { list: missing.map((c) => h.fields[c.key]).join(", ") })}
        </Text>
      )}
      <Row>
        <Button size="s" variant="secondary" prefixIcon="plus" href={localePath(lang, `/organizers/claim/${race.slug}`)}>
          {race.organizer ? h.fillIn : h.claimToFill}
        </Button>
      </Row>
    </Column>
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
