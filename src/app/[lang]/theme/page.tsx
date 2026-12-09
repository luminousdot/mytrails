import { connection } from "next/server";
import { Suspense } from "react";
import type { Metadata } from "next";
import { Barlow_Condensed, Fraunces, Inter, Manrope, Space_Grotesk } from "next/font/google";
import { ThemeLab } from "../../../components/theme-lab/ThemeLab";
import { ModerationShell } from "../../../components/ModerationShell";
import { ThemeLabBack } from "../../../components/theme-lab/ThemeLabBack";
import { getDictionary, localePath } from "../../../i18n";
import { pageLang } from "../../../i18n/server";
import { requireSuperadmin } from "../../../lib/auth/session";
import { getProfile, getRace, getRaces } from "../../../lib/races";

// Faces to compare with the live pair (Inter Tight and Geist, from the layout).
// Loaded here only, so the rest of the site doesn't download them.
const barlow = Barlow_Condensed({ variable: "--lab-barlow", subsets: ["latin", "latin-ext"], weight: ["500", "600", "700"] });
const grotesk = Space_Grotesk({ variable: "--lab-grotesk", subsets: ["latin", "latin-ext"] });
const inter = Inter({ variable: "--lab-inter", subsets: ["latin", "latin-ext"] });
const fraunces = Fraunces({ variable: "--lab-fraunces", subsets: ["latin", "latin-ext"] });
const manrope = Manrope({ variable: "--lab-manrope", subsets: ["latin", "latin-ext"] });

type Props = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { t } = await pageLang(params);
  // A tool for the team, not a page for search engines.
  return { title: t.themeLab.title, robots: { index: false, follow: false } };
}

export const prefetch = "force-disabled";

export default function ThemeLabPage({ params }: Props) {
  return (
    <Suspense fallback={null}>
      <AuthorizedThemeLab params={params} />
    </Suspense>
  );
}

async function AuthorizedThemeLab({ params }: Props) {
  await connection();
  const { lang } = await pageLang(params);
  // A tool for the superadmin only.
  await requireSuperadmin(lang, localePath(lang, "/theme"));
  const { races } = await getRaces();
  // Races with a photo make the cards look like the real calendar.
  const cards = races.filter((r) => r.cover?.url).slice(0, 3);
  const race = await getRace("velenje-trail");
  const profile = race ? await getProfile(race.id) : null;

  return (
    <ModerationShell toolbar={<ThemeLabBack fallback={localePath(lang, "/review")} label={getDictionary(lang).manage.back} />}>
      <div
        className={[barlow.variable, grotesk.variable, inter.variable, fraunces.variable, manrope.variable].join(" ")}
        style={{ display: "contents" }}
      >
        <ThemeLab cards={cards} race={race} profile={profile} />
      </div>
    </ModerationShell>
  );
}
