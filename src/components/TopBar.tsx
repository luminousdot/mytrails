"use client";

import {
  Button, Column, Drawer, Dropdown, Icon, IconButton, Line, Logo, NavIcon,
  Option, Row, Text, ToggleButton, VisuallyHidden,
} from "@once-ui-system/core";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { localePath } from "../i18n";
import { useI18n } from "../i18n/I18nProvider";
import { useRaceIndex } from "../lib/race-index";
import { countryName } from "../lib/race-utils";
import { app } from "../resources/app";
import { AccountMenu } from "./AccountMenu";
import { HeaderSearch } from "./HeaderSearch";
import { ALL_RACES_ID } from "./HomeSections";

function CalendarMenu() {
  const { lang, t } = useI18n();
  const { races } = useRaceIndex();
  const params = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const home = localePath(lang, "/");
  const calendar = localePath(lang, "/calendar");
  const onCalendar = pathname === calendar;
  const [open, setOpen] = useState(false);
  const countries = [...new Set(races.map((r) => r.country))]
    .map((value) => ({ value, label: countryName(value, lang) }))
    .sort((a, b) => a.label.localeCompare(b.label, lang));
  const options = [{ value: "all", label: t.nav.region }, ...countries];
  const current = options.find((c) => (pathname === home || onCalendar) && c.value === params.get("country")) ?? options[0];

  function choose(value: string) {
    setOpen(false);
    const query = new URLSearchParams(pathname === home || onCalendar ? window.location.search : "");
    if (value === "all") query.delete("country");
    else query.set("country", value);
    const href = (onCalendar ? calendar : home) + (query.size ? "?" + query : "") + (onCalendar ? "" : "#" + ALL_RACES_ID);
    if (pathname === home) {
      window.history.pushState(null, "", href);
      document.getElementById(ALL_RACES_ID)?.scrollIntoView();
    } else router.push(href);
  }

  return (
    <>
      <Row hide s={{ hide: false }}>
        <NavIcon active={open} aria-label={t.nav.main} onClick={() => setOpen(true)} />
      </Row>
      <Logo href={home} size="s" aria-label={app.name}
        icon={{ light: "/brand/mark-compact-light.svg", dark: "/brand/mark-compact-dark.svg" }} />
      <Row gap="8" vertical="center" s={{ hide: true }}>
        <Line vert height="20" background="neutral-alpha-weak" />
        <Dropdown selectedOption={current.value} onSelect={choose} trigger={
          <Button size="s" variant="tertiary" weight="default" suffixIcon="chevronDown">{current.label}</Button>
        }>
          <Column padding="4" gap="2" minWidth="12rem" maxHeight="65dvh" overflowY="auto">
            {options.map(({ value, label }) => (
              <Option key={value} value={value} label={label} selected={value === current.value}
                prefix={<Icon name={value === "all" ? "world" : "mapPin"} size="xs" />} />
            ))}
          </Column>
        </Dropdown>
      </Row>
      <Drawer side="left" open={open} onClose={() => setOpen(false)} title={t.nav.main}>
        <Column fillWidth gap="4">
          <Button href={localePath(lang, "/organizers")} variant="secondary">{t.nav.organizers}</Button>
          <Line marginY="8" />
          {options.map(({ value, label }) => (
            <ToggleButton key={value} label={label} selected={value === current.value}
              horizontal="start" onClick={() => choose(value)} />
          ))}
        </Column>
      </Drawer>
    </>
  );
}

export function TopBar() {
  const { lang, t } = useI18n();
  const pathname = usePathname();
  const links = [
    ["/calendar", t.nav.calendar], ["/series", t.series.nav], ["/my-races", t.myRaces.nav], ["/blog", t.blog.nav],
  ];
  return (
    <Row as="header" fillWidth borderBottom background="page" paddingX="16" minHeight="56"
      vertical="center" horizontal="between" gap="16" s={{ gap: "8" }} position="sticky" top="0" zIndex={2}>
      <VisuallyHidden as="a" href="#main" focusable>{t.nav.skip}</VisuallyHidden>
      <Row gap="8" vertical="center">
        <Suspense fallback={<Logo href={localePath(lang, "/")} text={app.name} size="s" />}>
          <CalendarMenu />
        </Suspense>
      </Row>
      <Row as="nav" aria-label={t.nav.main} s={{ hide: true }} gap="4" fillWidth center>
        {links.map(([path, label]) => {
          const href = localePath(lang, path);
          const active = pathname === href || pathname.startsWith(href + "/");
          return <ToggleButton key={path} size="s" href={href} label={label} selected={active}
            aria-current={active ? "page" : undefined} />;
        })}
      </Row>
      <Row gap="8" vertical="center" horizontal="end">
        <HeaderSearch expanded />
        <Dropdown placement="bottom-end" trigger={
          <IconButton data-border="rounded" variant="ghost" icon="bell" aria-label={t.nav.notifications}
            tooltip={t.nav.notifications} tooltipPosition="bottom" />
        }>
          <Column padding="16" gap="8" minWidth="12rem">
            <Text textVariant="label-strong-s">{t.nav.notifications}</Text>
            <Text textVariant="body-default-s">{t.nav.noNotifications}</Text>
          </Column>
        </Dropdown>
        <AccountMenu />
      </Row>
    </Row>
  );
}
