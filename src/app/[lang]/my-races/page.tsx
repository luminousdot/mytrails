import { Column } from "@once-ui-system/core";
import type { Metadata } from "next";
import { Suspense } from "react";
import { MyRegistrations } from "../../../components/MyRegistrations";
import { MyRaces } from "../../../components/MyRaces";
import { PageIntro } from "../../../components/organizer/PageIntro";
import { TopBar } from "../../../components/TopBar";
import { localePath } from "../../../i18n";
import { pageLang } from "../../../i18n/server";
import { getRaces } from "../../../lib/races";

type Props = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { t } = await pageLang(params);
  return { title: t.myRaces.title, robots: { index: false, follow: false } };
}

export default async function MyRacesPage({ params }: Props) {
  const { lang, t } = await pageLang(params);
  const { races } = await getRaces();
  return (
    <>
      <TopBar />
      <Column as="main" id="main" fillWidth horizontal="center" paddingX="24" paddingTop="32" paddingBottom="80">
        <Column maxWidth="l" gap="32" fillWidth>
          <PageIntro
            crumbs={[{ label: t.common.allRaces, href: localePath(lang, "/") }, { label: t.myRaces.title }]}
            title={t.myRaces.title}
            lead={t.myRaces.lead}
          />
          <Suspense><MyRegistrations races={races} lang={lang} /></Suspense>
          <MyRaces races={races} />
        </Column>
      </Column>
    </>
  );
}
