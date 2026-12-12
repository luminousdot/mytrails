import {
  Background,
  Button,
  type Colors,
  Column,
  Grid,
  Heading,
  Icon,
  Line,
  Media,
  Row,
  Tag,
  Text,
} from "@once-ui-system/core";
import { fill, localePath, type Dictionary, type Locale } from "../../i18n";

/** A screenshot in the reader's theme: the light and dark captures swap with the page. */
function ThemedShot({ name, alt, aspectRatio, sizes }: { name: string; alt: string; aspectRatio: string; sizes: string }) {
  return (
    <>
      {(["light", "dark"] as const).map((scheme) => (
        <Column key={scheme} fillWidth showIn={scheme}>
          <Media src={`/landing/${name}-${scheme}.jpg`} alt={alt} aspectRatio={aspectRatio} radius="l" border sizes={sizes} />
        </Column>
      ))}
    </>
  );
}

/** The Once UI "Features 2" block: a titled band, then a grid of six features. Its MatrixFx glow is dropped. */
export function LandingFeatures({ t }: { t: Dictionary }) {
  const l = t.landing;
  return (
    <Column fillWidth horizontal="center" borderTop="neutral-medium">
      <Row fillWidth horizontal="center" borderLeft="neutral-medium" borderRight="neutral-medium">
        <Background
          fill={false}
          fillWidth
          s={{ hide: true }}
          borderRight="neutral-medium"
          mask={{ x: "100%", y: "50%", radius: "50vh" }}
          lines={{ display: true, size: "8", angle: -45, thickness: 1, color: "neutral-border-medium" }}
        />
        <Column fillWidth>
          <Column fillWidth horizontal="center" padding="32">
            <Heading as="h2" textVariant="heading-strong-l" align="center" marginBottom="8">
              {l.featuresTitle}
            </Heading>
            <Text align="center" onBackground="neutral-strong" textVariant="body-default-s">
              {l.featuresLead}
            </Text>
          </Column>
        </Column>
        <Background
          fill={false}
          fillWidth
          s={{ hide: true }}
          borderLeft="neutral-medium"
          mask={{ x: 0, y: "50%", radius: "50vh" }}
          lines={{ display: true, size: "8", angle: 45, thickness: 1, color: "neutral-border-medium" }}
        />
      </Row>
      <Grid borderLeft borderTop columns="3" m={{ columns: 2 }} s={{ columns: 1 }}>
        {l.features.map((feature) => (
          <Column padding="40" borderBottom borderRight key={feature.title} fillWidth gap="24">
            <Row vertical="center" gap="16">
              <Row fit padding="8" radius="m" border="brand-alpha-medium" background="brand-alpha-weak">
                <Icon name={feature.icon} onBackground="brand-weak" size="xs" />
              </Row>
              <Heading as="h3" textVariant="label-default-m" onBackground="brand-weak">
                {feature.title}
              </Heading>
            </Row>
            <Text wrap="balance" onBackground="neutral-weak" textVariant="body-default-s">
              {feature.text}
            </Text>
          </Column>
        ))}
      </Grid>
    </Column>
  );
}

/** The Once UI "Features 16" block: two promo cards, here the race map and the fuel plan. */
export function LandingShowcase({ lang, t }: { lang: Locale; t: Dictionary }) {
  const l = t.landing;
  const cards = [
    { ...l.showcase[0], variant: "brand" as const, shot: "race-map", alt: l.mapAlt, href: localePath(lang, "/races/velenje-trail") },
    { ...l.showcase[1], variant: "accent" as const, shot: "fuel-plan", alt: l.fuelAlt, href: localePath(lang, "/races/velenje-trail") + "#fuel-plan" },
  ];
  return (
    <Row fillWidth horizontal="center" gap="24" s={{ direction: "column" }}>
      {cards.map((card) => (
        <Column
          key={card.title}
          fillWidth
          horizontal="center"
          padding="4"
          radius="xl"
          overflow="hidden"
          border={card.variant === "brand" ? "brand-alpha-weak" : "accent-alpha-weak"}
        >
          <Background
            position="absolute"
            top="0"
            left="0"
            gradient={{
              display: true,
              x: 0,
              y: 0,
              colorStart: card.variant === "brand" ? "brand-background-medium" : "accent-background-medium",
            }}
          />
          <Column fillWidth vertical="center" padding="32" gap="12">
            {"tag" in card && card.tag && (
              <Tag position="absolute" top="24" left="24" tone={card.variant} size="l">
                {card.tag}
              </Tag>
            )}
            <Heading as="h3" textVariant="label-strong-s" onBackground={`${card.variant}-weak` as Colors} marginTop="56">
              {card.title}
            </Heading>
            <Text wrap="balance" textVariant="heading-default-xl">
              {card.text}
            </Text>
          </Column>
          <ThemedShot name={card.shot} alt={card.alt} aspectRatio="16 / 10" sizes="640px" />
          <Row maxWidth="24rem" horizontal="center" padding="32">
            <Button fillWidth data-border="rounded" href={card.href} arrowIcon>
              {card.cta}
            </Button>
          </Row>
        </Column>
      ))}
    </Row>
  );
}

/** The Once UI "Features 13" block: an image beside numbered steps, here for organisers. */
export function LandingSteps({ lang, t, publishing = false }: { lang: Locale; t: Dictionary; publishing?: boolean }) {
  const l = t.landing;
  const steps = publishing ? l.publishSteps : l.steps;
  const last = steps.length - 1;
  return (
    <Row vertical="center" maxWidth="xl" padding="8" m={{ direction: "column-reverse" }}>
      <Column fillWidth maxWidth="28rem">
        <ThemedShot name="organizer-panel" alt={l.organizerAlt} aspectRatio="3 / 4" sizes="480px" />
      </Column>
      <Column fillWidth padding="xl" gap="16" horizontal="start" s={{ padding: "16" }}>
        <Heading as="h2" textVariant="display-strong-m">
          {publishing ? l.publishTitle : l.stepsTitle}
        </Heading>
        <Text onBackground="neutral-weak" textVariant="heading-default-xl" wrap="balance">
          {publishing ? l.publishLead : l.stepsLead}
        </Text>
        <Column as="ol" fillWidth paddingTop="24">
          {steps.map((step, index) => (
            <Row as="li" maxWidth="28rem" key={step.title} gap="32">
              <Column flex={1} minWidth="48" horizontal="center">
                <Row flex={1} horizontal="center">
                  {index === 0 && <Line position="absolute" top="0" width="16" background="brand-alpha-medium" />}
                  <Line vert background="brand-alpha-medium" />
                </Row>
                <Row
                  fillWidth
                  height="48"
                  center
                  textVariant="code-default-s"
                  onBackground="brand-weak"
                  radius="m"
                  background="brand-alpha-weak"
                  border="brand-alpha-weak"
                >
                  {index + 1}
                </Row>
                <Row flex={1} horizontal="center">
                  <Line vert background="brand-alpha-medium" />
                  {index === last && <Line position="absolute" bottom="0" width="16" background="brand-alpha-medium" />}
                </Row>
              </Column>
              <Column fillWidth gap="4" paddingY="16">
                <Text textVariant="heading-default-s" wrap="balance">
                  {step.title}
                </Text>
                <Text onBackground="neutral-weak" textVariant="body-default-xs" wrap="balance">
                  {step.text}
                </Text>
              </Column>
            </Row>
          ))}
        </Column>
        <Row paddingTop="16">
          <Button href={localePath(lang, publishing ? "/organizers/new" : "/organizers")} arrowIcon>
            {publishing ? t.org.addRace : l.stepsCta}
          </Button>
        </Row>
      </Column>
    </Row>
  );
}

/** The Once UI "Cta 1" block: the closing band above the footer. */
export function LandingCta({ lang, t, races }: { lang: Locale; t: Dictionary; races: number }) {
  const l = t.landing;
  return (
    <Column fillWidth horizontal="center" paddingX="l" paddingY="104" overflow="hidden" borderTop>
      <Background
        position="absolute"
        top="0"
        left="0"
        fill
        pointerEvents="none"
        gradient={{
          display: true,
          x: "50%",
          y: "100%",
          width: 320,
          height: 160,
          opacity: 100,
          colorStart: "brand-alpha-medium",
          colorEnd: "static-transparent",
        }}
        lines={{ display: true, opacity: 40, size: "24", thickness: 1, angle: 90, color: "neutral-alpha-medium" }}
        mask={{ x: "50%", y: "100%", radius: "40rem" }}
      />
      <Column maxWidth="s" horizontal="center" gap="24" align="center" zIndex={1}>
        <Text textVariant="label-default-s" onBackground="brand-medium">
          {l.ctaEyebrow}
        </Text>
        <Heading as="h2" textVariant="display-strong-m" wrap="balance">
          {l.ctaTitle}
        </Heading>
        <Text textVariant="body-default-l" onBackground="neutral-weak" wrap="balance">
          {fill(l.ctaLead, { n: races })}
        </Text>
        <Row gap="12" marginTop="16" s={{ direction: "column" }} horizontal="center">
          <Button data-border="rounded" href={localePath(lang, "/")} arrowIcon>
            {l.ctaPrimary}
          </Button>
          <Button variant="secondary" href={localePath(lang, "/organizers")}>{t.raceBlocks.organizers}</Button>
        </Row>
        <Text textVariant="body-default-s" onBackground="neutral-weak">
          {l.ctaNote}
        </Text>
      </Column>
    </Column>
  );
}
