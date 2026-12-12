import type { Metadata } from "next";
import { Suspense } from "react";
import { RacePredictor } from "../../../../components/tools/RacePredictor";
import { ToolPage } from "../../../../components/tools/ToolPage";
import { pageLang } from "../../../../i18n/server";
import { getToolRaces } from "../../../../lib/races";

type Props = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { t } = await pageLang(params);
  return { title: t.tools.predictor.title, description: t.tools.predictor.short };
}

export default async function Page({ params }: Props) {
  const [{ lang, t }, races] = await Promise.all([pageLang(params), getToolRaces()]);
  return (
    <ToolPage lang={lang} t={t} tool="predictor" title={t.tools.predictor.title} lead={t.tools.predictor.lead}>
      <Suspense>
        <RacePredictor races={races} />
      </Suspense>
    </ToolPage>
  );
}
