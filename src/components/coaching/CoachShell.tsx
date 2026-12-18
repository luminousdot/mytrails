"use client";

import {
  Column, IconButton, Line, Nav, NavGroup, NavItem, Row, Sidebar, SidebarContent, SidebarHeader, SidebarProvider, SidebarTrigger,
  Text, VisuallyHidden, selectNavHref, useSidebar,
} from "@once-ui-system/core";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import { localePath } from "../../i18n";
import { useI18n } from "../../i18n/I18nProvider";
import { AccountMenu } from "../AccountMenu";
import { SiteLogo } from "../SiteLogo";
import { InviteDialog } from "./InviteDialog";

/**
 * The coach's frame: Once UI's Sidebar as in the Dashboard block, with the library
 * and the runners. It folds, remembers its width, and is a drawer on a phone.
 * `athletes` arrives later than the menu, inside Suspense, so the menu shows at once.
 */
export function CoachShell({ athletes, children }: { athletes: ReactNode; children: ReactNode }) {
  return (
    <SidebarProvider persist="coach" defaultWidth={232}>
      <Frame athletes={athletes}>{children}</Frame>
    </SidebarProvider>
  );
}

function Frame({ athletes, children }: { athletes: ReactNode; children: ReactNode }) {
  const { lang, t } = useI18n();
  const m = t.coaching.menu;
  const pathname = usePathname() ?? "";
  const { mobile, setMobileOpen } = useSidebar();
  const library = localePath(lang, "/coach/library");
  return (
    <Column fillWidth height="100dvh">
      <Row as="header" fillWidth paddingX="16" height="56" minHeight="56" vertical="center" horizontal="between" gap="16">
        <VisuallyHidden as="a" href="#main" focusable>{t.coaching.skip}</VisuallyHidden>
        <Row gap="8" vertical="center">
          <SidebarTrigger icon="sidebar" aria-label={m.open} />
          <SiteLogo href={localePath(lang, "/")} />
        </Row>
        <AccountMenu />
      </Row>
      <Row fillWidth flex={1} minHeight={0} paddingX="8" paddingBottom="8" gap="8">
        <Sidebar aria-label={m.label} labels={{ resize: m.resize, menu: m.open }}>
          {mobile && (
            <SidebarHeader>
              <Row height="40" vertical="center" paddingLeft="12"><Text textVariant="heading-strong-s">{m.open}</Text></Row>
            </SidebarHeader>
          )}
          <SidebarContent>
            <Nav density="compact" tone="brand" aria-label={m.pages}>
              <NavItem icon="book" label={m.library} href={library} selected={selectNavHref(pathname, [library]) === library}
                onClick={() => setMobileOpen(false)} />
            </Nav>
            <Line marginY="8" background="neutral-alpha-weak" />
            {athletes}
          </SidebarContent>
        </Sidebar>
        <Column as="main" id="main" flex={1} minWidth={0} overflowY="auto" horizontal="center" background="surface" radius="l">
          <Column maxWidth="xl" gap="24" padding="24" fitHeight s={{ padding: "16" }}>{children}</Column>
        </Column>
      </Row>
    </Column>
  );
}

export type MenuAthlete = { id: string; name: string; demo: boolean };

/** The runners in the menu, and a way to one's own plan for a coach who is also someone's runner. */
export function AthleteNav({ athletes, isAthlete }: { athletes: MenuAthlete[]; isAthlete: boolean }) {
  const { lang, t } = useI18n();
  const m = t.coaching.menu;
  const pathname = usePathname() ?? "";
  const { mobile, collapsed, setMobileOpen } = useSidebar();
  const wide = mobile || !collapsed;
  const base = (id: string) => localePath(lang, `/coach/athletes/${encodeURIComponent(id)}`);
  // Each runner opens to their pages; the current runner's group stays open.
  const pages = athletes.flatMap((a) => [base(a.id), `${base(a.id)}/profile`]);
  const current = selectNavHref(pathname, pages);
  const [opened, setOpened] = useState<Set<string>>(new Set());
  const close = () => setMobileOpen(false);
  const [inviting, setInviting] = useState(false);
  return (
    <>
      {wide && (
        <Row fillWidth horizontal="between" vertical="center" paddingLeft="12" minHeight="32">
          <Text textVariant="label-default-s" onBackground="neutral-medium">{m.athletes}</Text>
          <IconButton size="s" variant="ghost" icon="plus" tooltip={m.invite} aria-label={m.invite}
            onClick={() => { close(); setInviting(true); }} />
        </Row>
      )}
      <InviteDialog open={inviting} onClose={() => setInviting(false)} />
      <Nav density="compact" tone="brand" aria-label={m.athletes}>
        {athletes.map((a) => {
          const here = current?.startsWith(base(a.id)) ?? false;
          return (
            <NavGroup key={a.id} icon="person" label={a.name} badge={a.demo ? m.demo : undefined}
              open={here || opened.has(a.id)}
              onOpenChange={(on) => setOpened((s) => { const n = new Set(s); if (on) n.add(a.id); else n.delete(a.id); return n; })}>
              <NavItem href={`${base(a.id)}/profile`} label={m.profile} selected={current === `${base(a.id)}/profile`} onClick={close} />
              <NavItem href={base(a.id)} label={m.calendar} selected={current === base(a.id)} onClick={close} />
            </NavGroup>
          );
        })}
      </Nav>
      {!athletes.length && wide && (
        <Text textVariant="body-default-s" onBackground="neutral-medium" style={{ paddingInline: 12 }}>{m.none}</Text>
      )}
      {isAthlete && (
        <>
          <Line marginY="8" background="neutral-alpha-weak" />
          <Nav density="compact" aria-label={m.myPlan}>
            <NavItem icon="person" label={m.myPlan} href={localePath(lang, "/coach/training")} onClick={close} />
          </Nav>
        </>
      )}
    </>
  );
}
