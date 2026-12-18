"use client";

import { Button, Column, Row, VisuallyHidden, selectNavHref } from "@once-ui-system/core";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { localePath } from "../../i18n";
import { useI18n } from "../../i18n/I18nProvider";
import { AccountMenu } from "../AccountMenu";
import { SiteLogo } from "../SiteLogo";

/** The runner's frame: a small top menu with Plan and Settings, and the coach's side for someone who is both. */
export function AthleteShell({ isCoach, children }: { isCoach: boolean; children: ReactNode }) {
  const { lang, t } = useI18n();
  const n = t.coaching.runnerNav;
  const pathname = usePathname() ?? "";
  const links = [
    { href: localePath(lang, "/coach/training"), label: n.plan },
    { href: localePath(lang, "/coach/settings"), label: n.settings },
  ];
  const current = selectNavHref(pathname, links.map((l) => l.href));
  return (
    <>
      <Row as="header" fillWidth background="page" paddingX="24" height="56" minHeight="56" vertical="center" horizontal="between"
        gap="16" position="sticky" top="0" zIndex={2} s={{ paddingX: "16" }}>
        <VisuallyHidden as="a" href="#main" focusable>{t.coaching.skip}</VisuallyHidden>
        <Row gap="16" vertical="center">
          <SiteLogo href={localePath(lang, "/")} />
          <Row as="nav" aria-label={n.label} gap="4">
            {links.map((l) => (
              <Button key={l.href} href={l.href} size="s" variant="tertiary" aria-current={l.href === current ? "page" : undefined}>{l.label}</Button>
            ))}
          </Row>
        </Row>
        <Row gap="8" vertical="center">
          {isCoach && <Button href={localePath(lang, "/coach/library")} size="s" variant="secondary">{t.coaching.menu.coachSide}</Button>}
          <AccountMenu />
        </Row>
      </Row>
      <Column as="main" id="main" fillWidth horizontal="center" paddingX="24" paddingTop="24" paddingBottom="80" s={{ paddingX: "16" }}>
        <Column maxWidth="m" gap="24">{children}</Column>
      </Column>
    </>
  );
}
