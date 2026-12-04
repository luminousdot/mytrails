"use client";

import { Button, IconButton, Logo, Row, SegmentedControl, ThemeSwitcher, useTheme, VisuallyHidden } from "@once-ui-system/core";
import { usePathname, useRouter } from "next/navigation";
import { localePath, locales, switchLocale, type Locale } from "../i18n";
import { AccountMenu } from "./AccountMenu";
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
        <Row gap="8" vertical="center">
          <HeaderSearch />
          <Row s={{ hide: true }} gap="4">
            <Button variant="tertiary" size="s" href={localePath(lang, "/series")}>
              {t.series.nav}
            </Button>
            <Button variant="tertiary" size="s" href={localePath(lang, "/organizers")}>
              {t.nav.organizers}
            </Button>
          </Row>
          {/* Phones: an icon, so the language and theme switches still fit. */}
          <Row hide s={{ hide: false }} gap="4">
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
              icon="people"
              href={localePath(lang, "/organizers")}
              tooltip={t.nav.organizers}
              tooltipPosition="bottom"
              aria-label={t.nav.organizers}
            />
          </Row>
          {/* Desktop: language and theme switches. Phone: one button each, to leave room for the account. */}
          <Row s={{ hide: true }} gap="8" vertical="center">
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
          <Row hide s={{ hide: false }} gap="2" vertical="center">
            <PhoneSwitches />
          </Row>
          <AccountMenu />
        </Row>
      </Row>
    </Row>
  );
}

/** Phone header: the other language as one button, and a theme toggle. */
function PhoneSwitches() {
  const { lang, t } = useI18n();
  const pathname = usePathname();
  const router = useRouter();
  const { resolvedTheme, setTheme } = useTheme();
  const other = locales.find((l) => l !== lang) ?? lang;
  return (
    <>
      <Button
        variant="tertiary"
        size="s"
        aria-label={t.nav.language}
        onClick={() => router.push(switchLocale(pathname, other as Locale))}
      >
        {other.toUpperCase()}
      </Button>
      <IconButton
        variant="tertiary"
        size="m"
        icon={resolvedTheme === "dark" ? "light" : "dark"}
        aria-label={resolvedTheme === "dark" ? t.nav.themeLight : t.nav.themeDark}
        onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
      />
    </>
  );
}
