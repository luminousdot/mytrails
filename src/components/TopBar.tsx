"use client";

import { Button, IconButton, Logo, Row, SegmentedControl, ThemeSwitcher, VisuallyHidden } from "@once-ui-system/core";
import { usePathname, useRouter } from "next/navigation";
import { localePath, locales, switchLocale, type Locale } from "../i18n";
import { useI18n } from "../i18n/I18nProvider";
import { app } from "../resources/app";
import { HeaderSearch } from "./HeaderSearch";

export function TopBar() {
  const { lang, t } = useI18n();
  const pathname = usePathname();
  const router = useRouter();
  return (
    <Row
      as="header"
      fillWidth
      horizontal="center"
      paddingX="24"
      paddingY="12"
      s={{ paddingX: "16" }}
      borderBottom
      background="page"
      position="sticky"
      top="0"
      zIndex={2}
    >
      <VisuallyHidden as="a" href="#main" focusable>
        {t.nav.skip}
      </VisuallyHidden>
      <Row maxWidth="l" vertical="center" horizontal="between" gap="16" s={{ gap: "8" }}>
        <Logo
          icon={{ light: "/brand/mark-compact-light.svg", dark: "/brand/mark-compact-dark.svg" }}
          text={app.name}
          href={localePath(lang, "/")}
          // The wordmark is Inter Tight Bold, set a little tighter than the titles.
          style={{ "--font-weight-heading-strong": 700, letterSpacing: "-0.03em" } as React.CSSProperties}
        />
        <Row gap="8" vertical="center" s={{ gap: "4" }}>
          <HeaderSearch />
          <Row s={{ hide: true }} gap="4">
            <Button variant="tertiary" size="s" href={localePath(lang, "/series")}>
              {t.series.nav}
            </Button>
            <Button variant="tertiary" size="s" href={localePath(lang, "/blog")}>
              {t.blog.nav}
            </Button>
            <Button variant="tertiary" size="s" href={localePath(lang, "/organizers")}>
              {t.nav.organizers}
            </Button>
          </Row>
          {/* Phones: an icon, so the language and theme switches still fit. */}
          <Row hide s={{ hide: false }} gap="2">
            <IconButton
              variant="tertiary"
              size="s"
              icon="flag"
              href={localePath(lang, "/series")}
              tooltip={t.series.nav}
              tooltipPosition="bottom"
              aria-label={t.series.nav}
            />
            <IconButton
              variant="tertiary"
              size="s"
              icon="newspaper"
              href={localePath(lang, "/blog")}
              tooltip={t.blog.nav}
              tooltipPosition="bottom"
              aria-label={t.blog.nav}
            />
            <IconButton
              variant="tertiary"
              size="s"
              icon="people"
              href={localePath(lang, "/organizers")}
              tooltip={t.nav.organizers}
              tooltipPosition="bottom"
              aria-label={t.nav.organizers}
            />
          </Row>
          <SegmentedControl
            fillWidth={false}
            compact
            sliding={false}
            semantics="radio"
            aria-label={t.nav.language}
            value={lang}
            onValueChange={(v) => router.push(switchLocale(pathname, v as Locale))}
            buttons={locales.map((l) => ({ value: l, label: l.toUpperCase(), tone: "brand" as const }))}
          />
          <ThemeSwitcher
            collapsed
            labels={{ system: t.nav.themeSystem, light: t.nav.themeLight, dark: t.nav.themeDark }}
          />
        </Row>
      </Row>
    </Row>
  );
}
