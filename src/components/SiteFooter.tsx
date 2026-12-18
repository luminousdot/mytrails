"use client";

import { SiteLogo } from "./SiteLogo";
import { Column, Grid, IconButton, Line, Row, SmartLink, Text } from "@once-ui-system/core";
import { usePathname } from "next/navigation";
import { localePath } from "../i18n";
import { useI18n } from "../i18n/I18nProvider";
import { app } from "../resources/app";
import { useFullMap } from "../lib/full-map";
import { isCoaching } from "../lib/coaching/paths";

/**
 * The site footer, after the Once UI "Footer 5" block without its signup strip
 * (there's no mailing list yet): the brand, three columns of links, then the
 * small print. The race map fills the screen, so it has none. The bottom
 * padding keeps the small print clear of the floating Ask Summi button.
 */
export function SiteFooter() {
  const { lang, t } = useI18n();
  const pathname = usePathname();
  const fullMap = useFullMap();
  if (fullMap || pathname.endsWith("/map") || pathname.endsWith("/mascot") || isCoaching(pathname)) return null;
  const f = t.footer;
  const columns = [
    {
      title: f.races,
      links: [
        { label: t.common.allRaces, href: localePath(lang, "/") },
        { label: t.series.nav, href: localePath(lang, "/series") },
        { label: t.blog.nav, href: localePath(lang, "/blog") },
        { label: t.landing.nav, href: localePath(lang, "/about") },
      ],
    },
    {
      title: t.tools.nav,
      links: [
        { label: t.tools.allTools, href: localePath(lang, "/tools") },
        { label: t.tools.predictor.title, href: localePath(lang, "/tools/race-time-predictor") },
        { label: t.tools.pace.title, href: localePath(lang, "/tools/trail-pace-calculator") },
        { label: t.tools.nutrition.title, href: localePath(lang, "/tools/fuel-planner") },
        { label: t.tools.season.title, href: localePath(lang, "/tools/season-planner") },
        { label: t.tools.shoes.title, href: localePath(lang, "/tools/shoe-finder") },
        { label: t.tools.strength.title, href: localePath(lang, "/tools/leg-strength") },
      ],
    },
    {
      title: f.organizers,
      links: [
        { label: t.nav.organizers, href: localePath(lang, "/organizers") },
        { label: f.addRace, href: localePath(lang, "/organizers/new") },
      ],
    },
  ];

  return (
    <Row as="footer" fillWidth horizontal="center" paddingX="24" paddingTop="64" paddingBottom="104" borderTop background="page">
      <Column maxWidth="l" gap="40">
        <Row gap="40" s={{ direction: "column" }}>
          <Column gap="12" flex={1} minWidth="0">
            <SiteLogo
              size="m"
              href={localePath(lang, "/")}
              style={{ "--font-weight-heading-strong": 700, letterSpacing: "-0.03em" } as React.CSSProperties}
            />
            <Row gap="4" vertical="center">
              <IconButton
                icon="instagram"
                size="s"
                variant="ghost"
                href="https://www.instagram.com/getmytrail.run/"
                aria-label="Instagram @getmytrail.run"
                tooltip="@getmytrail.run"
              />
              <SmartLink href="https://www.instagram.com/getmytrail.run/">@getmytrail.run</SmartLink>
            </Row>
            <Column maxWidth="20rem">
              <Text textVariant="body-default-s" onBackground="neutral-weak" wrap="pretty">
                {t.meta.description}
              </Text>
            </Column>
          </Column>
          <Grid columns="3" gap="32" style={{ flex: 2 }} s={{ columns: "2" }}>
            {columns.map((col) => (
              <Column as="nav" key={col.title} gap="12" aria-label={col.title}>
                <Text textVariant="label-strong-s" onBackground="neutral-strong">
                  {col.title}
                </Text>
                <Column as="ul" gap="8">
                  {col.links.map((link) => (
                    <li key={link.label}>
                      <SmartLink href={link.href} unstyled className="footer-link">
                        <Text textVariant="body-default-s" onBackground="neutral-weak">
                          {link.label}
                        </Text>
                      </SmartLink>
                    </li>
                  ))}
                </Column>
              </Column>
            ))}
          </Grid>
        </Row>
        <Line />
        <Row horizontal="between" gap="16" wrap>
          <Text textVariant="body-default-xs" onBackground="neutral-weak">
            © {app.name}. {f.rights}
          </Text>
          <Text textVariant="body-default-xs" onBackground="neutral-weak">
            {f.madeIn}
          </Text>
        </Row>
      </Column>
    </Row>
  );
}
