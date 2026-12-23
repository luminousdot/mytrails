"use client";

import {
  Avatar, Column, Icon, Nav, NavItem, Row, SegmentedControl, Sidebar, SidebarContent, SidebarFooter, SidebarHeader, SidebarProvider,
  SidebarTrigger, TabBar, TabBarItem, Text, ToggleButton, VisuallyHidden, WorkspaceSwitcher, useLayout, useSidebar,
} from "@once-ui-system/core";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useContext, useState, type ReactNode } from "react";
import { localePath } from "../../i18n";
import { useI18n } from "../../i18n/I18nProvider";
import { fold } from "../../lib/race-utils";
import { AccountMenu } from "../AccountMenu";
import { SiteLogo } from "../SiteLogo";
import { dayText } from "./boardKit";
import { InviteDialog } from "./InviteDialog";

/** `race` is the main race, while it is still ahead. */
export type MenuAthlete = { id: string; name: string; demo: boolean; race: { name: string; day: string; km: number; climb: number | null } | null };

type AssistantState = {
  runnerId: string | null;
  /** Shown beside the page on a wide screen. */
  docked: boolean;
  /** Asked for by the coach, so also shown where it covers the page. */
  drawer: boolean;
  expanded: boolean;
  setExpanded: (expanded: boolean) => void;
  close: () => void;
  /** Following a link out of the assistant: show the page it leads to. */
  leave: () => void;
};
const AssistantContext = createContext<AssistantState | null>(null);
export function useAssistant() {
  const state = useContext(AssistantContext);
  if (!state) throw new Error("useAssistant needs CoachShell");
  return state;
}

/**
 * The coach's frame: a slim top bar with Home (the runners) and Library, and inside a
 * runner a side menu with only that runner's pages. Their name on top opens a searchable
 * list to switch runners. On a phone Home and Library sit at the bottom, and the
 * runner's menu becomes a strip above the page.
 * The assistant opens on the right from the top bar.
 * `switcher` and `assistant` arrive later than the frame, inside Suspense, so the frame shows at once.
 */
export function CoachShell({ switcher, assistant, children }: { switcher: ReactNode; assistant: ReactNode; children: ReactNode }) {
  return (
    <SidebarProvider persist="coach" defaultWidth={232}>
      <Frame switcher={switcher} assistant={assistant}>{children}</Frame>
    </SidebarProvider>
  );
}

function Frame({ switcher, assistant, children }: { switcher: ReactNode; assistant: ReactNode; children: ReactNode }) {
  const { lang, t } = useI18n();
  const m = t.coaching.menu;
  const pathname = usePathname() ?? "";
  const home = localePath(lang, "/coach/athletes");
  const library = localePath(lang, "/coach/library");
  const inRunner = pathname.startsWith(`${home}/`);
  const { id } = useRunner();
  const { maxWidth } = useLayout();
  // Until the coach decides, the assistant is open beside a runner when there is room for both.
  const [asked, setAsked] = useState<boolean | null>(null);
  const [expanded, setExpanded] = useState(false);
  const docked = asked ?? inRunner;
  const shown = maxWidth("l") ? asked === true : docked;
  const full = docked && expanded;
  const close = () => { setAsked(false); setExpanded(false); };
  const state: AssistantState = {
    runnerId: inRunner ? id : null, docked, drawer: asked === true, expanded, setExpanded, close,
    leave: () => { setExpanded(false); if (maxWidth("l")) setAsked(false); },
  };
  const places = [
    { href: home, icon: "home", label: m.home },
    { href: library, icon: "book", label: m.library },
  ] as const;
  return (
    <AssistantContext value={state}>
    <Column fillWidth height="100dvh">
      <Row as="header" fillWidth paddingX="16" height="56" minHeight="56" vertical="center" horizontal="between" gap="16">
        <VisuallyHidden as="a" href="#main" focusable>{t.coaching.skip}</VisuallyHidden>
        <Row gap="16" vertical="center">
          <SiteLogo href={localePath(lang, "/")} />
          <Row as="nav" aria-label={m.pages} gap="4" s={{ hide: true }}>
            {places.map((p) => <TopLink key={p.href} {...p} current={pathname === p.href} />)}
          </Row>
        </Row>
        <Row gap="8" vertical="center">
          <ToggleButton size="m" prefixIcon="sparkle" label={t.coaching.assistant.title} selected={shown} aria-expanded={shown}
            onClick={() => (shown ? close() : setAsked(true))} />
          <AccountMenu />
        </Row>
      </Row>
      <Row fillWidth flex={1} minHeight={0} paddingX="8" paddingBottom="8" gap="8">
        {inRunner && (
          <Row fillHeight s={{ hide: true }}>
            <Sidebar aria-label={m.label} labels={{ resize: m.resize, menu: m.open }}>
              <SidebarHeader>{switcher}</SidebarHeader>
              <SidebarContent><RunnerPages /></SidebarContent>
              <SidebarFooter><SidebarTrigger icon="sidebar" labels={{ collapse: m.collapse, expand: m.expand, menu: m.open }} /></SidebarFooter>
            </Sidebar>
          </Row>
        )}
        <Column as="main" id="main" hide={full} l={{ hide: false }} flex={1} minWidth={0} overflowY="auto" horizontal="center" background="surface" radius="l">
          <Column maxWidth="xl" gap="24" padding="24" fitHeight s={{ padding: "16" }}>
            {inRunner && (
              <Column hide s={{ hide: false }} fillWidth gap="8">
                {switcher}
                <RunnerTabs />
              </Column>
            )}
            {children}
          </Column>
        </Column>
        {assistant}
      </Row>
      <TabBar aria-label={m.pages}>
        {places.map((p) => <TabBarItem key={p.href} href={p.href} icon={p.icon} label={p.label} selected={pathname === p.href} />)}
      </TabBar>
    </Column>
    </AssistantContext>
  );
}

/** A link in a coaching top bar. The page you are on is filled. */
export function TopLink({ href, label, icon, current }: { href: string; label: string; icon?: "home" | "book"; current: boolean }) {
  return (
    <ToggleButton href={href} size="m" prefixIcon={icon} label={label} selected={current} aria-current={current ? "page" : undefined} />
  );
}

/** The open runner's id and page, from the address. */
function useRunner() {
  const { lang, t } = useI18n();
  const m = t.coaching.menu;
  const home = localePath(lang, "/coach/athletes");
  const [segment = "", page = ""] = (usePathname() ?? "").slice(home.length + 1).split("/");
  const link = (id: string, to: string) => `${home}/${encodeURIComponent(id)}${to ? `/${to}` : ""}`;
  const id = decode(segment);
  const pages = [
    { page: "profile", icon: "person", label: m.profile },
    { page: "", icon: "calendar", label: m.calendar },
  ] as const;
  return { id, page, link, pages };
}

const decode = (s: string) => {
  try { return decodeURIComponent(s); } catch { return s; }
};

/** The runner's pages in the side menu. */
function RunnerPages() {
  const { t } = useI18n();
  const { id, page, link, pages } = useRunner();
  return (
    <Nav density="compact" tone="brand" aria-label={t.coaching.menu.runnerPages}>
      {pages.map((p) => <NavItem key={p.page} icon={p.icon} label={p.label} href={link(id, p.page)} selected={page === p.page} />)}
    </Nav>
  );
}

/** The same pages on a phone. */
function RunnerTabs() {
  const { t } = useI18n();
  const router = useRouter();
  const { id, page, link, pages } = useRunner();
  return (
    <SegmentedControl fillWidth aria-label={t.coaching.menu.runnerPages} value={page || "calendar"}
      onValueChange={(v) => router.push(link(id, v === "calendar" ? "" : v))}
      buttons={pages.map((p) => ({ value: p.page || "calendar", label: p.label }))} />
  );
}

/** Who is open, and a searchable list to switch. Switching keeps the page: calendar to calendar. */
export function RunnerSwitcher({ athletes }: { athletes: MenuAthlete[] }) {
  const { lang, t } = useI18n();
  const m = t.coaching.menu;
  const router = useRouter();
  const { collapsed, mobile } = useSidebar();
  const { id, page, link } = useRunner();
  const [inviting, setInviting] = useState(false);
  const current = athletes.find((a) => a.id === id);
  return (
    <>
      <WorkspaceSwitcher
        items={athletes.map((a) => ({
          value: a.id,
          label: a.name,
          description: raceLine(a, lang),
          prefix: <Avatar size="s" value={initials(a.name)} aria-hidden />,
          keywords: [fold(a.name)],
        }))}
        value={current?.id}
        onValueChange={(next) => router.push(link(next, page))}
        searchAbove={0}
        pinCurrent={false}
        onCreate={() => setInviting(true)}
        labels={{ title: m.athletes, search: m.search, noMatch: m.noMatch, empty: m.none, pick: m.pick, create: m.invite }}
        // Folded to icons, the menu shows the runner's initials alone.
        trigger={collapsed && !mobile ? (
          <Row as="button" center paddingY="8" fillWidth cursor="interactive" aria-label={current?.name ?? m.pick}>
            <Avatar size="s" value={current ? initials(current.name) : undefined} aria-hidden />
          </Row>
        ) : (
          <Row as="button" fillWidth gap="12" vertical="center" padding="8" radius="m" background="neutral-alpha-weak" cursor="interactive">
            <Avatar size="m" value={current ? initials(current.name) : undefined} aria-hidden />
            <Column flex={1} minWidth="0" gap="2" horizontal="start">
              <Text textVariant="label-strong-s" align="left" truncate>{current?.name ?? m.pick}</Text>
              {current && raceLine(current, lang) && (
                <Text textVariant="body-default-xs" onBackground="neutral-medium" align="left" truncate>{raceLine(current, lang)}</Text>
              )}
            </Column>
            <Icon name="chevronDown" size="xs" onBackground="neutral-medium" />
          </Row>
        )}
      />
      <InviteDialog open={inviting} onClose={() => setInviting(false)} />
    </>
  );
}

/** "Demo Trail · 14 Apr" */
export const raceLine = (a: MenuAthlete, lang: string) =>
  a.race ? `${a.race.name} · ${dayText(a.race.day, lang, { day: "numeric", month: "short" })}` : undefined;

export const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join("");
