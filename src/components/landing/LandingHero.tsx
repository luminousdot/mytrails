import { Background, Button, Column, Heading, Line, Row, Tag, Text } from "@once-ui-system/core";
import { localePath, plural, type Dictionary, type Locale } from "../../i18n";

/**
 * The Once UI "Hero 12" block: headline, two buttons and a row of numbers.
 * Its BlobFx and CountFx come from @once-ui-system/fx, which we don't have, so
 * the glow is Hero 13's gradient Background and the numbers are plain.
 */
export function LandingHero({
  lang,
  t,
  stats,
}: {
  lang: Locale;
  t: Dictionary;
  stats: { races: number; countries: number; series: number };
}) {
  const l = t.landing;
  const items = [
    { n: stats.races, label: l.statRaces },
    { n: stats.countries, label: l.statCountries },
    { n: stats.series, label: l.statSeries },
  ];
  return (
    <Column fillWidth horizontal="center" overflow="hidden" paddingTop="xl" paddingX="l">
      <Background
        position="absolute"
        top="0"
        left="0"
        gradient={{
          display: true,
          x: "50%",
          y: 0,
          width: "80%",
          height: "60%",
          colorStart: "brand-background-medium",
        }}
      />
      <Column maxWidth="l" horizontal="center" gap="32" paddingBottom="xl">
        <Column maxWidth="m" gap="16" horizontal="center">
          <Button href={localePath(lang, "/blog/new-race-page")} variant="tertiary" size="s" suffixIcon="chevronRight">
            <Row gap="8" vertical="center">
              <Tag tone="brand" size="s">
                {l.badge}
              </Tag>
              <Text textVariant="label-default-s" onBackground="brand-medium">
                {l.badgeText}
              </Text>
            </Row>
          </Button>
          <Heading as="h1" textVariant="display-default-l" align="center" wrap="balance">
            {l.title}
            <Text onBackground="brand-medium">.</Text>
          </Heading>
          <Text textVariant="heading-default-l" onBackground="neutral-weak" align="center" wrap="balance">
            {l.lead}
          </Text>
          <Row gap="12" paddingTop="8" wrap horizontal="center">
            <Button href={localePath(lang, "/")} size="l" arrowIcon>
              {l.primary}
            </Button>
            <Button href={localePath(lang, "/organizers")} size="l" variant="secondary">
              {l.secondary}
            </Button>
          </Row>
        </Column>

        <Row fillWidth horizontal="center" gap="40" paddingTop="24" wrap>
          {items.map((item, i) => (
            <Row key={i} gap="40" vertical="center">
              {i > 0 && <Line vert height="40" background="neutral-alpha-weak" s={{ hide: true }} />}
              <Column gap="4" horizontal="center">
                <Heading as="p" textVariant="display-default-s">
                  {item.n}
                </Heading>
                <Text textVariant="label-default-s" onBackground="neutral-weak">
                  {plural(lang, item.n, item.label)}
                </Text>
              </Column>
            </Row>
          ))}
        </Row>
      </Column>
    </Column>
  );
}
