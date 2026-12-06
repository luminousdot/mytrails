"use client";

import {
  Button, Column, Drawer, Dropdown, IconButton, Logo, NavIcon,
  Row, Text, ToggleButton, VisuallyHidden,
} from "@once-ui-system/core";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { localePath } from "../i18n";
import { useI18n } from "../i18n/I18nProvider";
import { app } from "../resources/app";
import { AccountMenu } from "./AccountMenu";
import { HeaderSearch } from "./HeaderSearch";

function CalendarMenu() {
  const { lang, t } = useI18n();
  const home = localePath(lang, "/");
  const [open, setOpen] = useState(false);

  return (
    <>
      <Row hide s={{ hide: false }}>
        <NavIcon active={open} aria-label={t.nav.main} onClick={() => setOpen(true)} />
      </Row>
      <Logo href={home} text={app.name} size="s" aria-label={app.name}
        icon={{ light: "/brand/mark-compact-light.svg", dark: "/brand/mark-compact-dark.svg" }} />
      <Drawer side="left" open={open} onClose={() => setOpen(false)} title={t.nav.main}>
        <Column fillWidth gap="4">
          <Button href={localePath(lang, "/organizers")} variant="secondary">{t.nav.organizers}</Button>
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
        <CalendarMenu />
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
