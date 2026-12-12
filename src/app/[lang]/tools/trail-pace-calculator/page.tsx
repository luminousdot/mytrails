import type { Metadata } from "next";
import { Suspense } from "react";
import { PaceCalculator } from "../../../../components/tools/PaceCalculator";
import { ToolPage } from "../../../../components/tools/ToolPage";
import { pageLang } from "../../../../i18n/server";
import { getToolRaces } from "../../../../lib/races";

type Props = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { t } = await pageLang(params);
  return { title: t.tools.pace.title, description: t.tools.pace.short };
}

export default async function Page({ params }: Props) {
  const [{ lang, t }, races] = await Promise.all([pageLang(params), getToolRaces()]);
  return (
    <ToolPage lang={lang} t={t} tool="pace" title={t.tools.pace.title} lead={t.tools.pace.lead}>
      <Suspense>
        <PaceCalculator races={races} />
      </Suspense>
    </ToolPage>
  );
}
