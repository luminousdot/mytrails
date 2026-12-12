import type { Metadata } from "next";
import { ShoeFinder } from "../../../../components/tools/ShoeFinder";
import { ToolPage } from "../../../../components/tools/ToolPage";
import { pageLang } from "../../../../i18n/server";

type Props = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { t } = await pageLang(params);
  return { title: t.tools.shoes.title, description: t.tools.shoes.short };
}

export default async function Page({ params }: Props) {
  const { lang, t } = await pageLang(params);
  return (
    <ToolPage lang={lang} t={t} tool="shoes" title={t.tools.shoes.title} lead={t.tools.shoes.lead}>
      <ShoeFinder />
    </ToolPage>
  );
}
