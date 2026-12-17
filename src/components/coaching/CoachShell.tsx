"use client";

import { Button, Column, Row, VisuallyHidden } from "@once-ui-system/core";
import { usePathname } from "next/navigation";
import { localePath } from "../../i18n";
import { useI18n } from "../../i18n/I18nProvider";
import { AccountMenu } from "../AccountMenu";
import { SiteLogo } from "../SiteLogo";

/** The frame of every coaching screen: its own small menu in place of the site's. */
export function CoachShell({ children }: { children: React.ReactNode }) {
  const { lang, t } = useI18n();
  const pathname = usePathname();
  const links = [{ href: localePath(lang, "/coach/library"), label: t.coaching.title }];
  return (
    <>
      <Row as="header" fillWidth background="page" paddingX="24" height="56" minHeight="56" vertical="center" horizontal="between"
        gap="16" position="sticky" top="0" zIndex={2} s={{ paddingX: "16" }}>
        <VisuallyHidden as="a" href="#main" focusable>{t.coaching.skip}</VisuallyHidden>
        <Row gap="16" vertical="center">
          <SiteLogo href={localePath(lang, "/")} />
          <Row as="nav" aria-label={t.coaching.nav} gap="4">
            {links.map((l) => (
              <Button key={l.href} href={l.href} size="s" variant="tertiary" aria-current={pathname === l.href ? "page" : undefined}>{l.label}</Button>
            ))}
          </Row>
        </Row>
        <AccountMenu />
      </Row>
      <Column as="main" id="main" fillWidth horizontal="center" paddingX="24" paddingTop="24" paddingBottom="80" s={{ paddingX: "16" }}>
        <Column maxWidth="l" gap="24">{children}</Column>
      </Column>
    </>
  );
}
