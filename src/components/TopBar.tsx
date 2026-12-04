"use client";

import { Button, Logo, Row, VisuallyHidden } from "@once-ui-system/core";
import { localePath } from "../i18n";
import { AccountMenu } from "./AccountMenu";
import { useI18n } from "../i18n/I18nProvider";
import { app } from "../resources/app";
import { HeaderSearch } from "./HeaderSearch";

export function TopBar() {
  const { lang, t } = useI18n();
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
          {/* Wide screens: the sections as links. Phones get them in the bottom tab bar. */}
          <Row s={{ hide: true }} gap="4">
            <Button variant="tertiary" size="s" prefixIcon="bookmark" href={localePath(lang, "/my-races")}>
              {t.myRaces.nav}
            </Button>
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
          <AccountMenu />
        </Row>
      </Row>
    </Row>
  );
}

