import type { Metadata } from "next";
import { Suspense } from "react";
import { FuelPlanner } from "../../../../components/tools/FuelPlanner";
import { ToolPage } from "../../../../components/tools/ToolPage";
import { pageLang } from "../../../../i18n/server";
import { getToolRaces } from "../../../../lib/races";

type Props = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { t } = await pageLang(params);
  return { title: t.tools.nutrition.title, description: t.tools.nutrition.short };
}

export default async function Page({ params }: Props) {
  const [{ lang, t }, races] = await Promise.all([pageLang(params), getToolRaces()]);
  return (
    <ToolPage lang={lang} t={t} tool="nutrition" title={t.tools.nutrition.title} lead={t.tools.nutrition.lead}>
      <Suspense>
        <FuelPlanner races={races} />
      </Suspense>
    </ToolPage>
  );
}
