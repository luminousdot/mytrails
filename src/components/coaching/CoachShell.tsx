"use client";

import {
  Avatar, Column, Icon, Row, SegmentedControl, SidebarProvider, TabBar, TabBarItem, Text, ToggleButton, VisuallyHidden, WorkspaceSwitcher, useLayout, useSidebar,
} from "@once-ui-system/core";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useContext, useState, useSyncExternalStore, type ReactNode } from "react";
import { localePath } from "../../i18n";
import { useI18n } from "../../i18n/I18nProvider";
import { fold } from "../../lib/race-utils";
import { AccountMenu } from "../AccountMenu";
import { SiteLogo } from "../SiteLogo";
import { dayText } from "./boardKit";
import { CoachSidebar, PageLinks } from "./CoachSidebar";
import { InviteDialog } from "./InviteDialog";

/** `race` is the main race, while it is still ahead. */
export type MenuAthlete = { id: string; name: string; demo: boolean; days: number[]; injuries: string; race: { name: string; day: string; km: number; climb: number | null } | null };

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
 * Where a page can put its own second level of navigation in the side panel (with a
 * portal), so its state stays in the page. Null until the panel is there.
 */
const PanelContext = createContext<HTMLElement | null>(null);
export const useSidePanel = () => useContext(PanelContext);

/**
 * The coach's frame: CoachSidebar on the left, the page, and the assistant on the right.
 * On a phone Home and Library sit at the bottom, under a small top bar. Wherever the
 * sidebar's names don't show, the runner's menu is a strip above the page.
 * `switcher`, `runners` and `assistant` arrive later than the frame, inside Suspense, so the frame shows at once.
 */
type Slots = { switcher: ReactNode; runners: ReactNode; assistant: ReactNode; children: ReactNode };
export function CoachShell({ children, ...slots }: Slots) {
  const [folded, setFolded] = useFolded();
  return (
    // For the menu's fold and its shortcut (⌘B); its width is fixed.
    <SidebarProvider collapsed={folded} onCollapsedChange={setFolded}>
      <Frame {...slots}>{children}</Frame>
    </SidebarProvider>
  );
}

// Menu, workout library, month and assistant side by side, with days about 100px wide.
const ROOMY = "(min-width: 1800px)";
const onRoomyChange = (listener: () => void) => {
  const query = matchMedia(ROOMY);
  query.addEventListener("change", listener);
  return () => query.removeEventListener("change", listener);
};

const FOLDED = "mytrails.coach-menu.v1";
const foldListeners = new Set<() => void>();
const onFoldChange = (listener: () => void) => {
  foldListeners.add(listener);
  return () => { foldListeners.delete(listener); };
};
// Where the browser refuses storage, the fold still works until the page is left.
let foldedNow: boolean | null = null;
const readFolded = () => {
  if (foldedNow === null) {
    try { foldedNow = localStorage.getItem(FOLDED) === "folded"; } catch { foldedNow = false; }
  }
  return foldedNow;
};

/** Whether the coach folded the menu, remembered on this device. Open in the server's HTML. */
function useFolded() {
  const folded = useSyncExternalStore(onFoldChange, readFolded, () => false);
  const set = (next: boolean) => {
    foldedNow = next;
    try { localStorage.setItem(FOLDED, next ? "folded" : "open"); } catch { /* not remembered */ }
    foldListeners.forEach((listener) => listener());
  };
  return [folded, set] as const;
}

function Frame({ switcher, runners, assistant, children }: Slots) {
  const { lang, t } = useI18n();
  const m = t.coaching.menu;
  const pathname = usePathname() ?? "";
  const home = localePath(lang, "/coach/athletes");
  const library = localePath(lang, "/coach/library");
  const inRunner = pathname.startsWith(`${home}/`);
  const { id, page, link, pages } = useRunner();
  const { collapsed, setCollapsed } = useSidebar();
  const { maxWidth } = useLayout();
  // Until the coach decides, the assistant is open beside a runner when the calendar keeps readable days.
  const roomy = useSyncExternalStore(onRoomyChange, () => matchMedia(ROOMY).matches, () => false);
  const [asked, setAsked] = useState<boolean | null>(null);
  const [expanded, setExpanded] = useState(false);
  const docked = asked ?? (inRunner && roomy);
  const shown = maxWidth("l") ? asked === true : docked;
  const full = docked && expanded;
  // Beside a calendar with less room, the menu folds to its rail while the assistant is open.
  const squeezed = inRunner && docked && !roomy;
  const folded = collapsed || squeezed;
  const close = () => { setAsked(false); setExpanded(false); };
  const [panel, setPanel] = useState<HTMLElement | null>(null);
  const toggleAssistant = () => (shown ? close() : setAsked(true));
  const state: AssistantState = {
    runnerId: inRunner ? id : null, docked, drawer: asked === true, expanded, setExpanded, close,
    leave: () => { setExpanded(false); if (maxWidth("l")) setAsked(false); },
  };
  const places = [
    { href: home, icon: "home", label: m.home, current: pathname === home || inRunner },
    { href: library, icon: "book", label: m.library, current: pathname === library },
  ] as const;
  const runnerPages = inRunner ? pages.map((p) => ({ href: link(id, p.page), icon: p.icon, label: p.label, current: page === p.page })) : [];
  return (
    <AssistantContext value={state}>
    <PanelContext value={panel}>
    <Column fillWidth height="100dvh">
      <VisuallyHidden as="a" href="#main" focusable>{t.coaching.skip}</VisuallyHidden>
      <Row as="header" hide s={{ hide: false }} fillWidth paddingX="16" height="56" minHeight="56" vertical="center" horizontal="between" gap="16">
        <SiteLogo href={localePath(lang, "/")} />
        <Row gap="8" vertical="center">
          <ToggleButton size="m" prefixIcon="sparkle" label={t.coaching.assistant.title} selected={shown} aria-expanded={shown} onClick={toggleAssistant} />
          <AccountMenu />
        </Row>
      </Row>
      <Row fillWidth flex={1} minHeight={0} padding="8" gap="8" s={{ paddingTop: "0" }}>
        <CoachSidebar places={places} assistant={{ shown, toggle: toggleAssistant }} folded={folded}
          onFold={(next) => { if (!next && squeezed) close(); setCollapsed(next); }}>
          {inRunner ? <>{switcher}<PageLinks title={m.runnerPages} pages={runnerPages} /></>
            : pathname === library ? <Column ref={setPanel} fillWidth gap="16" /> : runners}
        </CoachSidebar>
        <Column as="main" id="main" hide={full} l={{ hide: false }} flex={1} minWidth={0} overflowY="auto" horizontal="center" background="surface" radius="l">
          <Column maxWidth="xl" gap="24" padding="24" fitHeight s={{ padding: "16" }}>
            {inRunner && (
              <Column hide={!folded} m={{ hide: false }} maxWidth="xs" gap="8" s={{ maxWidth: "s" }}>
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
        {places.map((p) => <TabBarItem key={p.href} href={p.href} icon={p.icon} label={p.label} selected={p.current} />)}
      </TabBar>
    </Column>
    </PanelContext>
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

/** The runner's pages where the sidebar's names don't show. */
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
        trigger={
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
        }
      />
      <InviteDialog open={inviting} onClose={() => setInviting(false)} />
    </>
  );
}

/** "Demo Trail · 14 Apr" */
export const raceLine = (a: MenuAthlete, lang: string) =>
  a.race ? `${a.race.name} · ${dayText(a.race.day, lang, { day: "numeric", month: "short" })}` : undefined;

export const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join("");
