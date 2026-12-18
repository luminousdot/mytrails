"use client";

import { Column, Row, ToggleButton, selectNavHref } from "@once-ui-system/core";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { localePath } from "../../i18n";
import { useWords } from "./useWords";

/** Settings in augo's shape: topics on the left, the open one on the right. Only topics that have content. */
export function SettingsMenu({ children }: { children: ReactNode }) {
  const { lang, c } = useWords();
  const s = c.runner.settings;
  const pathname = usePathname() ?? "";
  const links = [
    { href: localePath(lang, "/coach/settings"), label: s.account },
    { href: localePath(lang, "/coach/settings/privacy"), label: s.privacy },
  ];
  const current = selectNavHref(pathname, links.map((l) => l.href));
  return (
    <Row fillWidth gap="32" s={{ direction: "column", gap: "16" }}>
      <Column as="nav" aria-label={s.label} gap="4" flex={0} style={{ minWidth: "10rem" }} s={{ direction: "row" }}>
        {links.map((l) => (
          <ToggleButton key={l.href} href={l.href} selected={l.href === current} aria-current={l.href === current ? "page" : undefined}
            horizontal="start" fillWidth label={l.label} />
        ))}
      </Column>
      <Column fillWidth minWidth="0" gap="24">{children}</Column>
    </Row>
  );
}
