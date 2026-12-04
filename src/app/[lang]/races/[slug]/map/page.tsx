import { permanentRedirect } from "next/navigation";
import { localePath, hasLocale, defaultLocale } from "../../../../../i18n";

// The map view is now the race page itself for races with a GPX course.
export default async function RaceMapPage({ params }: { params: Promise<{ lang: string; slug: string }> }) {
  const { lang, slug } = await params;
  permanentRedirect(localePath(hasLocale(lang) ? lang : defaultLocale, `/races/${slug}`));
}
