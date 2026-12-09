"use client";

import { Column, Heading, Row, SmartLink, Text } from "@once-ui-system/core";
import { localePath } from "../i18n";
import { useI18n } from "../i18n/I18nProvider";
import type { RaceSeries } from "../lib/types";

/**
 * A compact strip of series below the stat tiles and above the race explorer.
 * Runners who follow a circuit (WST, etc.) get a one-click entry point without
 * touching the series filter. Uses Logo from Once UI via each series logo_url,
 * falling back to a text pill when no logo is available.
 */
export function HomeSeriesStrip({ series }: { series: RaceSeries[] }) {
  const { lang, t } = useI18n();
  const l = t.landing;
  if (series.length === 0) return null;

  return (
    <Column as="section" gap="16" fillWidth aria-label={l.seriesStripTitle}>
      <Row fillWidth vertical="center" horizontal="between" gap="16" wrap>
        <Column gap="2">
          <Heading as="h2" textVariant="heading-strong-s">
            {l.seriesStripTitle}
          </Heading>
          <Text textVariant="body-default-s" onBackground="neutral-weak">
            {l.seriesStripLead}
          </Text>
        </Column>
        <SmartLink href={localePath(lang, "/series")} suffixIcon="arrowRight">
          {t.series.nav}
        </SmartLink>
      </Row>
      <Row as="ul" gap="8" wrap className="series-rail">
        {series.map((s) => (
          <li key={s.slug} style={{ listStyle: "none" }}>
            <SmartLink
              href={localePath(lang, `/series/${s.slug}`)}
              unstyled
            >
              <Row
                padding="12"
                paddingX="16"
                radius="full"
                border
                background="surface"
                vertical="center"
                gap="8"
                style={{ transition: "var(--transition-micro-medium)", whiteSpace: "nowrap" }}
              >
                {s.logo_url && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={s.logo_url}
                    alt=""
                    aria-hidden
                    width={20}
                    height={20}
                    style={{ objectFit: "contain", borderRadius: 2 }}
                  />
                )}
                <Text textVariant="label-default-s" onBackground="neutral-strong">
                  {s.title}
                </Text>
              </Row>
            </SmartLink>
          </li>
        ))}
      </Row>
    </Column>
  );
}
