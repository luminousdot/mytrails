"use client";

import {
  Column, Drawer, Dropdown, IconButton, Line, Nav, NavGroup, NavIcon, NavItem, NavSection, Option, Row, SmartLink, TabBar, TabBarItem, Text, ToggleButton, VisuallyHidden, type IconName,
} from "@once-ui-system/core";
import { createContext, useContext, useState, useSyncExternalStore, type ReactNode } from "react";
import { localePath } from "../../i18n";
import { useI18n } from "../../i18n/I18nProvider";
import { app } from "../../resources/app";
import { AccountMenu } from "../AccountMenu";
import { SiteLogo, TriangleMark } from "../SiteLogo";
import { TOOLS } from "../tools/ToolBits";
import { InviteDialog } from "./InviteDialog";
import "./sideFrame.css";

export type SideLink = { href: string; icon: IconName; label: string; current: boolean; /** Unread messages, as useUnread's badge() writes them. */ badge?: string };

/**
 * Where a page can put its own second level of navigation in the side panel (with a
 * portal), so its state stays in the page. Null until the panel is there.
 */
const PanelContext = createContext<HTMLElement | null>(null);
export const useSidePanel = () => useContext(PanelContext);

type FrameProps = Omit<MenuProps, "children" | "onSite"> & {
  /** The second level. */
  panel: ReactNode;
  /** The second level above the page, wherever the panel is away. */
  strip?: ReactNode;
  /** Set by the frame, for useSidePanel. */
  panelNode: HTMLElement | null;
  onPanel: (node: HTMLElement | null) => void;
  contentWidth: "m" | "xl";
  /** Beside the page, like the assistant. */
  aside?: ReactNode;
  hideMain?: boolean;
  children: ReactNode;
};

/**
 * The signed-in frame a coach and a runner share: the menu on the left and the page. On
 * a phone the first level sits at the bottom, under a small top bar. The public site
 * keeps its own header instead.
 */
export function SideFrame({ panel, strip, panelNode, onPanel, contentWidth, aside, hideMain = false, children, ...menu }: FrameProps) {
  const { t } = useI18n();
  const { assistant, places, folded } = menu;
  const [site, setSite] = useState(false);
  return (
    <PanelContext value={panelNode}>
      <Column className="side-frame" fillWidth height="100dvh">
        <VisuallyHidden as="a" href="#main" focusable>{t.coaching.skip}</VisuallyHidden>
        <Row as="header" hide s={{ hide: false }} fillWidth paddingX="16" height="56" minHeight="56" vertical="center" horizontal="between" gap="16">
          <Row gap="4" vertical="center">
            <NavIcon active={site} aria-label={t.nav.main} onClick={() => setSite(true)} />
            <SiteLogo href={menu.home} />
          </Row>
          <Row gap="8" vertical="center">
            {assistant && <ToggleButton size="m" prefixIcon="sparkle" label={assistant.label} selected={assistant.shown} aria-expanded={assistant.shown} onClick={assistant.toggle} />}
            <AccountMenu />
          </Row>
        </Row>
        <Row fillWidth flex={1} minHeight={0} padding="8" gap="8" s={{ paddingTop: "0" }}>
          <SideMenu {...menu} onSite={() => setSite(true)}>
            {panel}
            <Column ref={onPanel} fillWidth gap="16" />
          </SideMenu>
          <Column as="main" id="main" hide={hideMain} l={{ hide: false }} flex={1} minWidth={0} overflowY="auto" horizontal="center" background="surface" radius="l">
            <Column maxWidth={contentWidth} gap="24" padding="24" fitHeight s={{ padding: "16" }}>
              {strip && <Column hide={!folded} m={{ hide: false }} fillWidth>{strip}</Column>}
              {children}
            </Column>
          </Column>
          {aside}
        </Row>
        <Drawer side="left" size="s" open={site} onClose={() => setSite(false)} title={app.name}><SiteLinks /></Drawer>
        <TabBar aria-label={t.coaching.menu.pages}>
          {places.map((p) => <TabBarItem key={p.href} href={p.href} icon={p.icon} label={p.label} selected={p.current} badge={!!p.badge} />)}
        </TabBar>
      </Column>
    </PanelContext>
  );
}

type MenuProps = {
  label: string;
  /** Where the logo leads: the coach's feed or the runner's plan. */
  home: string;
  /** The first level, the same everywhere. */
  places: readonly SideLink[];
  /** The second level, for the place you are in. */
  children: ReactNode;
  assistant?: { shown: boolean; toggle: () => void; label: string };
  /** The invite button's words, for a coach. */
  invite?: string;
  /** Opens the drawer with the site's pages. */
  onSite: () => void;
  /** The place has no second level, so there is only the rail and nothing to fold. */
  bare?: boolean;
  folded: boolean;
  onFold: (folded: boolean) => void;
};

/**
 * Navigation in two levels, from Once UI's Sidebar9 block: a rail that is the
 * same everywhere, and beside it a panel for the place you are in, with the account at the
 * bottom. Without the block's borders, as everywhere on the site. On a tablet, or folded,
 * only the rail stays.
 */
function SideMenu({ label, home, invite, places, children, assistant, onSite, bare = false, folded: closed, onFold }: MenuProps) {
  const { t } = useI18n();
  const m = t.coaching.menu;
  const [inviting, setInviting] = useState(false);
  const folded = bare || closed;
  const fold = folded ? m.expand : m.collapse;
  return (
    <Row as="aside" aria-label={label} fillHeight background="surface" radius="l" overflow="hidden" s={{ hide: true }}>
      <Column fillHeight width="6rem" minWidth="6rem" paddingY="12" gap="8" horizontal="center" background="neutral-alpha-weak">
        <Row paddingY="8" marginBottom="8">
          <SmartLink href={home} unstyled aria-label={app.name}><TriangleMark size={28} /></SmartLink>
        </Row>
        {places.map((p) => (
          <IconButton key={p.href} icon={p.icon} size="l" variant={p.current ? "primary" : "ghost"} href={p.href} aria-label={p.label}
            aria-current={p.current ? "page" : undefined} tooltip={p.label} tooltipPosition="right" />
        ))}
        {assistant && (
          <IconButton icon="sparkle" size="l" variant="ghost" aria-label={assistant.label} aria-expanded={assistant.shown}
            tooltip={assistant.label} tooltipPosition="right" onClick={assistant.toggle}
            style={assistant.shown ? { background: "var(--neutral-alpha-medium)" } : undefined} />
        )}
        <Row paddingY="8" fillWidth horizontal="center"><Line width="24" background="neutral-alpha-medium" /></Row>
        <Row m={{ hide: true }}><SiteRail /></Row>
        {/* A tablet has no hover to name the icons, so it gets the drawer with names. */}
        <Row hide m={{ hide: false }}>
          <IconButton icon="menu" size="l" variant="ghost" aria-label={app.name} tooltip={app.name} tooltipPosition="right" onClick={onSite} />
        </Row>
        <Column flex={1} vertical="end" horizontal="center" gap="8">
          <Row hide={bare} m={{ hide: true }}>
            <IconButton icon="sidebar" size="l" variant="ghost" aria-label={fold} aria-expanded={!folded} tooltip={fold} tooltipPosition="right"
              onClick={() => onFold(!folded)} />
          </Row>
          {invite && (
            <IconButton icon="plus" size="l" variant="ghost" aria-label={invite} tooltip={invite} tooltipPosition="right" onClick={() => setInviting(true)}
              style={{ background: "var(--neutral-alpha-weak)" }} />
          )}
          {/* The account moves here when the menu with names is away. */}
          <Row hide={!folded} m={{ hide: false }} paddingTop="8"><AccountMenu placement="right-end" /></Row>
        </Column>
      </Column>

      <Column fillHeight width="16rem" gap="12" padding="12" hide={folded} m={{ hide: true }}>
        {/* The inner padding keeps focus rings from being cut off where these scroll. */}
        <Column minHeight={0} fillWidth gap="16" padding="4" overflowY="auto" style={{ flex: "0 1 auto" }}>{children}</Column>
        <Column flex={1} />
        <Line background="neutral-alpha-weak" />
        <AccountMenu named placement="top-start" />
      </Column>
      {invite && <InviteDialog open={inviting} onClose={() => setInviting(false)} />}
    </Row>
  );
}

/** Pages of the place you are in, such as the open runner's. */
export function PageLinks({ title, pages }: { title: string; pages: readonly SideLink[] }) {
  return (
    <Nav aria-label={title} density="compact" collapsed={false} fillWidth>
      {pages.map((p) => (
        <NavItem key={p.href} icon={p.icon} href={p.href} label={p.label} selected={p.current} badge={p.badge} aria-current={p.current ? "page" : undefined} />
      ))}
    </Nav>
  );
}

/** The public site's own pages, the same for a coach and a runner. They open with the site's header. */
function useSitePages() {
  const { lang, t } = useI18n();
  const pages = [
    ["/", "mountains", t.coaching.menu.racesHome], ["/calendar", "medal", t.nav.calendar], ["/series", "flag", t.series.nav],
    ["/my-races", "bookmark", t.myRaces.nav], ["/blog", "newspaper", t.blog.nav],
  ] as const;
  const tools = [...TOOLS.map((tool) => ({ path: tool.path, label: t.tools[tool.key].title })), { path: "/tools", label: t.tools.allTools }];
  return {
    pages: pages.map(([path, icon, label]) => ({ href: localePath(lang, path), icon, label })),
    tools: tools.map(({ path, label }) => ({ href: localePath(lang, path), label })),
  };
}

/** The site's pages as icons in the first level, each named on hover. Once UI's own collapsed Nav shows no names. */
function SiteRail() {
  const { t } = useI18n();
  const { pages, tools } = useSitePages();
  return (
    <Column as="nav" aria-label={app.name} gap="4" horizontal="center">
      {pages.map((p) => (
        <IconButton key={p.href} icon={p.icon} size="m" variant="ghost" href={p.href} aria-label={p.label} tooltip={p.label} tooltipPosition="right" />
      ))}
      <Dropdown placement="right-start" closeAfterClick
        trigger={<IconButton icon="grid" size="m" variant="ghost" aria-label={t.tools.nav} tooltip={t.tools.nav} tooltipPosition="right" />}>
        <Column padding="4" gap="2" minWidth={14}>
          {tools.map((tool) => <Option key={tool.href} value={tool.href} href={tool.href} label={tool.label} />)}
        </Column>
      </Dropdown>
    </Column>
  );
}

/** The same pages with their names, in the drawer on a phone or tablet. */
function SiteLinks() {
  const { t } = useI18n();
  const { pages, tools } = useSitePages();
  return (
    <Nav aria-label={app.name} density="compact" collapsed={false} rail={false} fillWidth>
      <NavSection>
        {pages.map((p) => <NavItem key={p.href} icon={p.icon} href={p.href} label={p.label} />)}
        <NavGroup icon="grid" label={t.tools.nav}>
          {tools.map((tool) => <NavItem key={tool.href} href={tool.href} label={tool.label} />)}
        </NavGroup>
      </NavSection>
    </Nav>
  );
}

/** The same pages as a row above the page, wherever the panel is away. */
export function PageStrip({ title, pages }: { title: string; pages: readonly SideLink[] }) {
  return (
    <Row as="nav" aria-label={title} gap="4" wrap>
      {pages.map((p) => (
        <ToggleButton key={p.href} href={p.href} selected={p.current} aria-current={p.current ? "page" : undefined} prefixIcon={p.icon} label={p.badge ? `${p.label} (${p.badge})` : p.label} />
      ))}
    </Row>
  );
}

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

/** Whether the menu was folded, remembered on this device. Open in the server's HTML. */
export function useFolded() {
  const folded = useSyncExternalStore(onFoldChange, readFolded, () => false);
  const set = (next: boolean) => {
    foldedNow = next;
    try { localStorage.setItem(FOLDED, next ? "folded" : "open"); } catch { /* not remembered */ }
    foldListeners.forEach((listener) => listener());
  };
  return [folded, set] as const;
}
