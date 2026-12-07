"use client";

import { Column, Grid, Line, Logo, Row, SmartLink, Text } from "@once-ui-system/core";
import { usePathname } from "next/navigation";
import { localePath } from "../i18n";
import { useI18n } from "../i18n/I18nProvider";
import { app } from "../resources/app";
import { useFullMap } from "../lib/full-map";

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
  if (fullMap || pathname.endsWith("/map") || pathname.endsWith("/mascot")) return null;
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
      title: f.organizers,
      links: [
        { label: t.nav.organizers, href: localePath(lang, "/organizers") },
        { label: f.addRace, href: localePath(lang, "/organizers/new") },
      ],
    },
    {
      title: f.data,
      links: [
        { label: "ITRA", href: "https://itra.run" },
        { label: "mountain-race.rs", href: "https://mountain-race.rs" },
      ],
    },
  ];

  return (
    <Row as="footer" fillWidth horizontal="center" paddingX="24" paddingTop="64" paddingBottom="104" borderTop background="page">
      <Column maxWidth="l" gap="40">
        <Row gap="40" s={{ direction: "column" }}>
          <Column gap="12" flex={1} minWidth="0">
            <Logo
              icon={{ light: "/brand/mark-compact-light.svg", dark: "/brand/mark-compact-dark.svg" }}
              text={app.name}
              href={localePath(lang, "/")}
              style={{ "--font-weight-heading-strong": 700, letterSpacing: "-0.03em" } as React.CSSProperties}
            />
            <SmartLink href="https://www.instagram.com/getmytrail.run/">@getmytrail.run</SmartLink>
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
