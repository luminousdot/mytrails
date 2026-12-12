import type { Metadata } from "next";
import { Suspense } from "react";
import { SeasonPlanner } from "../../../../components/tools/SeasonPlanner";
import { ToolPage } from "../../../../components/tools/ToolPage";
import { pageLang } from "../../../../i18n/server";
import { getToolRaces } from "../../../../lib/races";

type Props = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { t } = await pageLang(params);
  return { title: t.tools.season.title, description: t.tools.season.short };
}

export default async function Page({ params }: Props) {
  const [{ lang, t }, races] = await Promise.all([pageLang(params), getToolRaces()]);
  return (
    <ToolPage lang={lang} t={t} tool="season" title={t.tools.season.title} lead={t.tools.season.lead}>
      <Suspense>
        <SeasonPlanner races={races} />
      </Suspense>
    </ToolPage>
  );
}
