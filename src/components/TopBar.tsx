"use client";

import {
  Button, Column, Drawer, Dropdown, IconButton, Logo, NavIcon,
  MegaMenu, Row, Text, VisuallyHidden,
} from "@once-ui-system/core";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { localePath } from "../i18n";
import { useI18n } from "../i18n/I18nProvider";
import { authClient } from "../lib/auth/client";
import { app } from "../resources/app";
import { AccountMenu } from "./AccountMenu";
import { HeaderSearch } from "./HeaderSearch";
import { TOOLS } from "./tools/ToolBits";

function CalendarMenu({ links }: { links: string[][] }) {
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
          {links.map(([path, label]) => <Button key={path} href={localePath(lang, path)} variant="secondary" onClick={() => setOpen(false)}>{label}</Button>)}
        </Column>
      </Drawer>
    </>
  );
}

export function TopBar() {
  const { lang, t } = useI18n();
  const pathname = usePathname();
  const { data: session } = authClient.useSession();
  const links = session ? [
    ["/calendar", t.nav.calendar], ["/series", t.series.nav], ["/my-races", t.myRaces.nav], ["/tools", t.tools.nav], ["/blog", t.blog.nav],
  ] : [["/", t.raceBlocks.runners], ["/tools", t.tools.nav], ["/organizers", t.nav.raceOrganizers], ["/blog", t.blog.nav]];
  return (
    <Row as="header" className="sticky-topbar" fillWidth borderBottom background="page" paddingX="16" height="56" minHeight="56"
      vertical="center" horizontal="between" gap="16" s={{ gap: "8" }} position="sticky" top="0" zIndex={2}>
      <VisuallyHidden as="a" href="#main" focusable>{t.nav.skip}</VisuallyHidden>
      <Row gap="8" vertical="center">
        <CalendarMenu links={links} />
      </Row>
      <Row as="nav" aria-label={t.nav.main} s={{ hide: true }} fillWidth center>
        <MegaMenu
          className="site-mega-menu"
          menuGroups={links.map(([path, label]) => {
            const href = localePath(lang, path);
            const active = pathname === href || (path !== "/" && pathname.startsWith(href + "/"));
            if (path !== "/tools") return { id: path, label, href, selected: active };
            // Tools opens a panel with every tool, grouped as on the tools page.
            return {
              id: path,
              label,
              selected: active,
              suffixIcon: "chevronDown" as const,
              // Two balanced columns: the race tools plus the hub link, then the planning tools.
              sections: (["race", "plan"] as const).map((group) => ({
                title: group === "race" ? t.tools.groupRace : t.tools.groupPlan,
                links: [
                  ...TOOLS.filter((tool) => tool.group === group).map((tool) => ({
                    label: t.tools[tool.key].title,
                    description: t.tools[tool.key].short,
                    icon: tool.icon,
                    href: localePath(lang, tool.path),
                    selected: pathname === localePath(lang, tool.path),
                  })),
                  ...(group === "race"
                    ? [{ label: t.tools.allTools, description: t.tools.homeLead, icon: "grid" as const, href, selected: pathname === href }]
                    : []),
                ],
              })),
            };
          })}
        />
      </Row>
      <Row gap="8" vertical="center" horizontal="end">
        <HeaderSearch />
        {session && <Dropdown placement="bottom-end" trigger={
          <IconButton data-border="rounded" variant="ghost" icon="bell" aria-label={t.nav.notifications}
            tooltip={t.nav.notifications} tooltipPosition="bottom" />
        }>
          <Column padding="16" gap="8" minWidth="12rem">
            <Text textVariant="label-strong-s">{t.nav.notifications}</Text>
            <Text textVariant="body-default-s">{t.nav.noNotifications}</Text>
          </Column>
        </Dropdown>}
        <AccountMenu />
      </Row>
    </Row>
  );
}
