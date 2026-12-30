"use client";

import {
  Avatar, Column, Icon, Row, SidebarProvider, Text, WorkspaceSwitcher, useLayout, useSidebar,
} from "@once-ui-system/core";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useContext, useState, useSyncExternalStore, type ReactNode } from "react";
import { localePath } from "../../i18n";
import { useI18n } from "../../i18n/I18nProvider";
import { fold } from "../../lib/race-utils";
import { dayText } from "./boardKit";
import { PageLinks, PageStrip, SideFrame, useFolded } from "./SideFrame";
import { badge, UnreadProvider, useUnread } from "./Unread";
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
 * The coach's frame: the side menu on the left, the page, and the assistant on the right.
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
      <UnreadProvider><Frame {...slots}>{children}</Frame></UnreadProvider>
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

function Frame({ switcher, runners, assistant, children }: Slots) {
  const { lang, t } = useI18n();
  const m = t.coaching.menu;
  const pathname = usePathname() ?? "";
  const home = localePath(lang, "/coach/athletes");
  const library = localePath(lang, "/coach/library");
  const { runners: unread } = useUnread();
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
  const squeezed = inRunner && page === "" && docked && !roomy;
  const folded = collapsed || squeezed;
  const close = () => { setAsked(false); setExpanded(false); };
  const [panel, setPanel] = useState<HTMLElement | null>(null);
  const toggleAssistant = () => (shown ? close() : setAsked(true));
  const state: AssistantState = {
    runnerId: inRunner ? id : null, docked, drawer: asked === true, expanded, setExpanded, close,
    leave: () => { setExpanded(false); if (maxWidth("l")) setAsked(false); },
  };
  const places = [
    { href: home, icon: "home", label: m.home, current: pathname === home || inRunner, badge: badge(Object.values(unread).reduce((a, b) => a + b, 0)) },
    { href: library, icon: "book", label: m.library, current: pathname === library },
  ] as const;
  const runnerPages = inRunner ? pages.map((p) => ({ href: link(id, p.page), icon: p.icon, label: p.label, current: page === p.page, badge: p.page === "messages" ? badge(unread[id]) : undefined })) : [];
  return (
    <AssistantContext value={state}>
      <SideFrame label={m.label} home={home} places={places} folded={folded} contentWidth="xl" hideMain={full} onPanel={setPanel} panelNode={panel}
        onFold={(next) => { if (!next && squeezed) close(); setCollapsed(next); }}
        invite={m.invite} assistant={{ shown, toggle: toggleAssistant, label: t.coaching.assistant.title }} aside={assistant}
        panel={inRunner ? <>{switcher}<PageLinks title={m.runnerPages} pages={runnerPages} /></>
          : pathname === library ? null : runners}
        strip={inRunner ? <Column fillWidth gap="8"><Column maxWidth="xs" s={{ maxWidth: "s" }}>{switcher}</Column><PageStrip title={m.runnerPages} pages={runnerPages} /></Column> : null}>
        {children}
      </SideFrame>
    </AssistantContext>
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
    { page: "feed", icon: "shoe", label: m.feed },
    { page: "goals", icon: "trophy", label: m.goals },
    { page: "messages", icon: "chat", label: m.messages },
  ] as const;
  return { id, page, link, pages };
}

const decode = (s: string) => {
  try { return decodeURIComponent(s); } catch { return s; }
};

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
