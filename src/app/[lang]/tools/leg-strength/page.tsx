import type { Metadata } from "next";
import { Suspense } from "react";
import { LegStrength } from "../../../../components/tools/LegStrength";
import { ToolPage } from "../../../../components/tools/ToolPage";
import { pageLang } from "../../../../i18n/server";
import { getStrengthRaces } from "../../../../lib/races";

type Props = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { t } = await pageLang(params);
  return { title: t.tools.strength.title, description: t.tools.strength.short };
}

export default async function Page({ params }: Props) {
  const [{ lang, t }, races] = await Promise.all([pageLang(params), getStrengthRaces()]);
  return (
    <ToolPage lang={lang} t={t} tool="strength" title={t.tools.strength.title} lead={t.tools.strength.lead}>
      <Suspense>
        <LegStrength races={races} />
      </Suspense>
    </ToolPage>
  );
}
