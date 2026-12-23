"use client";

import { Column, Icon, IconButton, Line, Row, SmartLink, ToggleButton, type IconName } from "@once-ui-system/core";
import { useState, type ReactNode } from "react";
import { localePath } from "../../i18n";
import { useI18n } from "../../i18n/I18nProvider";
import { app } from "../../resources/app";
import { AccountMenu } from "../AccountMenu";
import { TriangleMark } from "../SiteLogo";
import { InviteDialog } from "./InviteDialog";

export type SideLink = { href: string; icon: IconName; label: string; current: boolean };

type Props = {
  /** The first level, the same everywhere: Home and Library. */
  places: readonly SideLink[];
  /** The second level, for the place you are in. */
  children: ReactNode;
  assistant: { shown: boolean; toggle: () => void };
  folded: boolean;
  onFold: (folded: boolean) => void;
};

/**
 * The coach's navigation in two levels, from Once UI's Sidebar9 block: a rail that is the
 * same everywhere, and beside it a panel for the place you are in, with the account at the
 * bottom. Without the block's borders, as everywhere on the site. On a tablet, or folded,
 * only the rail stays.
 */
export function CoachSidebar({ places, children, assistant, folded, onFold }: Props) {
  const { lang, t } = useI18n();
  const m = t.coaching.menu;
  const [inviting, setInviting] = useState(false);
  const fold = folded ? m.expand : m.collapse;
  return (
    <Row as="aside" aria-label={m.label} fillHeight background="surface" radius="l" overflow="hidden" s={{ hide: true }}>
      <Column fillHeight width="6rem" minWidth="6rem" paddingY="12" gap="8" horizontal="center" background="neutral-alpha-weak">
        <Row paddingY="8" marginBottom="8">
          <SmartLink href={localePath(lang, "/")} unstyled aria-label={app.name}><TriangleMark size={28} /></SmartLink>
        </Row>
        {places.map((p) => (
          <IconButton key={p.href} icon={p.icon} size="l" variant={p.current ? "primary" : "ghost"} href={p.href} aria-label={p.label}
            aria-current={p.current ? "page" : undefined} tooltip={p.label} tooltipPosition="right" />
        ))}
        <IconButton icon="sparkle" size="l" variant="ghost" aria-label={t.coaching.assistant.title} aria-expanded={assistant.shown}
          tooltip={t.coaching.assistant.title} tooltipPosition="right" onClick={assistant.toggle}
          style={assistant.shown ? { background: "var(--neutral-alpha-medium)" } : undefined} />
        <Column flex={1} vertical="end" horizontal="center" gap="8">
          <Row m={{ hide: true }}>
            <IconButton icon="sidebar" size="l" variant="ghost" aria-label={fold} aria-expanded={!folded} tooltip={fold} tooltipPosition="right"
              onClick={() => onFold(!folded)} />
          </Row>
          <IconButton icon="plus" size="l" variant="ghost" aria-label={m.invite} tooltip={m.invite} tooltipPosition="right" onClick={() => setInviting(true)}
            style={{ background: "var(--neutral-alpha-weak)" }} />
          {/* The account moves here when the menu with names is away. */}
          <Row hide={!folded} m={{ hide: false }} paddingTop="8"><AccountMenu placement="right-end" /></Row>
        </Column>
      </Column>

      <Column fillHeight width="16rem" gap="16" padding="16" hide={folded} m={{ hide: true }}>
        <Column flex={1} minHeight={0} fillWidth gap="16" overflowY="auto">{children}</Column>
        <Line background="neutral-alpha-weak" />
        <AccountMenu named placement="top-start" />
      </Column>
      <InviteDialog open={inviting} onClose={() => setInviting(false)} />
    </Row>
  );
}

/** The open runner's pages in the panel. */
export function PageLinks({ title, pages }: { title: string; pages: readonly SideLink[] }) {
  return (
    <Column as="nav" aria-label={title} fillWidth gap="2">
      {pages.map((p) => (
        <ToggleButton key={p.href} fillWidth horizontal="start" href={p.href} selected={p.current} aria-current={p.current ? "page" : undefined}>
          <Row fillWidth gap="12" vertical="center" textVariant="label-default-s">
            <Icon name={p.icon} size="xs" onBackground="neutral-medium" />
            {p.label}
          </Row>
        </ToggleButton>
      ))}
    </Column>
  );
}
