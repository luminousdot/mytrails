import { Column, Heading } from "@once-ui-system/core";
import type { Metadata } from "next";
import { PageIntro } from "../../../components/organizer/PageIntro";
import { ToolPhotoCards } from "../../../components/tools/ToolBits";
import { TopBar } from "../../../components/TopBar";
import { localePath } from "../../../i18n";
import { pageLang } from "../../../i18n/server";

type Props = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { t } = await pageLang(params);
  return { title: t.tools.title, description: t.tools.lead };
}

export default async function ToolsPage({ params }: Props) {
  const { lang, t } = await pageLang(params);
  return (
    <>
      <TopBar />
      <Column as="main" id="main" fillWidth horizontal="center" paddingX="24" paddingTop="32" paddingBottom="80" s={{ paddingX: "16" }}>
        <Column maxWidth="44rem" gap="56" fillWidth>
          <PageIntro
            crumbs={[{ label: t.common.allRaces, href: localePath(lang, "/") }, { label: t.tools.nav }]}
            title={t.tools.title}
            lead={t.tools.lead}
          />
          <Column as="section" gap="20">
            <Heading as="h2" textVariant="heading-strong-l">{t.tools.groupRace}</Heading>
            <ToolPhotoCards only="race" />
          </Column>
          <Column as="section" gap="20">
            <Heading as="h2" textVariant="heading-strong-l">{t.tools.groupPlan}</Heading>
            <ToolPhotoCards only="plan" />
          </Column>
        </Column>
      </Column>
    </>
  );
}
