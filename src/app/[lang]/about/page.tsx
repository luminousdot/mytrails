import { Column, Meta } from "@once-ui-system/core";
import type { Metadata } from "next";
import { LandingFaq } from "../../../components/landing/LandingFaq";
import { LandingHero } from "../../../components/landing/LandingHero";
import { LandingNewsletter } from "../../../components/landing/LandingNewsletter";
import { LandingCta, LandingFeatures, LandingShowcase, LandingSteps } from "../../../components/landing/LandingSections";
import { TopBar } from "../../../components/TopBar";
import { localePath, locales } from "../../../i18n";
import { pageLang } from "../../../i18n/server";
import { getRaces } from "../../../lib/races";
import { getAllSeries } from "../../../lib/series";
import { app } from "../../../resources/app";

type Props = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang, t } = await pageLang(params);
  return Meta.generate({
    title: t.landing.metaTitle,
    description: t.landing.metaDescription,
    baseURL: app.baseURL,
    path: localePath(lang, "/about"),
    image: `${app.baseURL}/landing/race-map-light.jpg`,
    alternates: locales.map((l) => ({ hrefLang: l, href: `${app.baseURL}${localePath(l, "/about")}` })),
  });
}

/**
 * The landing page that presents mytrail.run, built from Once UI blocks:
 * Hero 12, Features 2, Features 16, Features 13, FAQ 6, Newsletter 2 and Cta 1.
 */
export default async function About({ params }: Props) {
  const { lang, t } = await pageLang(params);
  const { races } = await getRaces();
  const series = await getAllSeries();
  const stats = { races: races.length, countries: new Set(races.map((r) => r.country)).size, series: series.length };

  return (
    <>
      <TopBar />
      <Column as="main" id="main" fillWidth horizontal="center">
        <LandingHero lang={lang} t={t} stats={stats} />
        <Column maxWidth="l" paddingX="24" gap="104" paddingBottom="104">
          <LandingFeatures t={t} />
          <LandingShowcase lang={lang} t={t} />
          <LandingSteps lang={lang} t={t} />
          <LandingFaq countries={stats.countries} />
        </Column>
        <LandingNewsletter />
        <LandingCta lang={lang} t={t} races={stats.races} />
      </Column>
    </>
  );
}
