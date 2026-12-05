import { Column, Heading } from "@once-ui-system/core";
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
        <Heading as="h1" textVariant="heading-strong-xl">{t.nav.calendar}</Heading>
        <Suspense><RaceCalendar races={races} /></Suspense>
      </Column>
    </>
  );
}
