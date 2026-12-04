"use client";

import { Column, Icon, Row, SmartLink, Text } from "@once-ui-system/core";
import { usePathname } from "next/navigation";
import { localePath } from "../i18n";
import { useI18n } from "../i18n/I18nProvider";

/**
 * Phones: the main sections as a bar along the bottom, in thumb reach.
 * Wide screens keep them in the top bar instead.
 */
export function TabBar() {
  const { lang, t } = useI18n();
  const pathname = usePathname();
  const tabs = [
    { href: "/", icon: "mountains", label: t.nav.races },
    { href: "/my-races", icon: "bookmark", label: t.myRaces.nav },
    { href: "/series", icon: "flag", label: t.series.nav },
    { href: "/blog", icon: "newspaper", label: t.blog.nav },
  ] as const;
  const home = localePath(lang, "/");
  const active = (href: string) => {
    const path = localePath(lang, href);
    if (href === "/") return pathname === home || pathname.startsWith(`${home}/races`);
    return pathname === path || pathname.startsWith(`${path}/`);
  };

  return (
    <>
      {/* Keeps the end of every page clear of the bar. */}
      <Row hide s={{ hide: false }} height="80" aria-hidden />
      <Row
        as="nav"
        aria-label={t.nav.main}
        hide
        s={{ hide: false }}
        position="fixed"
        bottom="0"
        left="0"
        right="0"
        zIndex={3}
        background="page"
        borderTop
        paddingX="8"
        horizontal="between"
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
      >
        {tabs.map((tab) => {
          const on = active(tab.href);
          return (
            <SmartLink
              key={tab.href}
              href={localePath(lang, tab.href)}
              unstyled
              aria-current={on ? "page" : undefined}
              style={{ flex: 1, textDecoration: "none" }}
            >
              <Column fillWidth horizontal="center" gap="4" paddingY="8">
                {/* The current section's icon is filled. */}
                <Icon name={tab.icon} size="s" variant={on ? "solid" : "line"} onBackground={on ? "brand-strong" : "neutral-weak"} />
                <Text textVariant="label-default-xs" onBackground={on ? "neutral-strong" : "neutral-weak"}>
                  {tab.label}
                </Text>
              </Column>
            </SmartLink>
          );
        })}
      </Row>
    </>
  );
}
