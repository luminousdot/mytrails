import { Button, Column, Heading, Line, Row, StatusIndicator, Tag, Text } from "@once-ui-system/core";
import { Suspense } from "react";
import { RaceCalendar } from "../../../components/RaceCalendar";
import { TopBar } from "../../../components/TopBar";
import { pageLang } from "../../../i18n/server";
import { getRaces } from "../../../lib/races";

export default async function CalendarPage({ params }: { params: Promise<{ lang: string }> }) {
  const [{ t }, { races }] = await Promise.all([pageLang(params), getRaces()]);
  return (
    <>
      <TopBar />
      <Column as="main" id="main" maxWidth="l" marginX="auto" padding="24" gap="24" s={{ padding: "12" }}>
        <Column as="section" fillWidth paddingY="64" s={{ paddingY: "32" }}>
          <Row fillWidth vertical="center" gap="8">
            <Line flex={1} maxWidth="16" background="neutral-alpha-weak" />
            <Tag variant="announce" background="overlay" paddingY="4" paddingLeft="8" paddingRight="16">
              <StatusIndicator pulse marginRight="8" />
              <Text className="calendar-hero-shine" wrap="nowrap">{t.nav.region}</Text>
            </Tag>
            <Line flex={1} background="neutral-alpha-weak" />
          </Row>
          <Column fillWidth paddingX="24" paddingY="40" s={{ paddingX: "16", paddingY: "24" }}>
            <Heading as="h1" textVariant="display-default-m" wrap="balance">
              {t.nav.calendar}{" "}
              <Text as="span" onBackground="brand-weak">{t.calendarHero.region}</Text>
            </Heading>
          </Column>
          <Row fillWidth vertical="center" gap="8">
            <Line flex={1} maxWidth="16" background="neutral-alpha-weak" />
            <Button href="#race-calendar" suffixIcon="arrowDown">{t.calendarHero.browse}</Button>
            <Line flex={1} background="neutral-alpha-weak" />
          </Row>
        </Column>
        <Column id="race-calendar" fillWidth style={{ scrollMarginTop: "5rem" }}>
          <Suspense><RaceCalendar races={races} /></Suspense>
        </Column>
      </Column>
    </>
  );
}
