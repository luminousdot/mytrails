import "@once-ui-system/core/css/styles.css";
import "@once-ui-system/core/css/tokens.css";
import "../../resources/custom.css";
import { ScrollToTop } from "@once-ui-system/blocks";
import { CookieNotice } from "../../components/CookieNotice";

import { Column } from "@once-ui-system/core/components/Column";
import { Row } from "@once-ui-system/core/components/Row";
import { ThemeInit } from "@once-ui-system/core/components/ThemeInit";
import type { Metadata, Viewport } from "next";
import { Geist_Mono, Manrope } from "next/font/google";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { RaceIndexLoader } from "../../components/RaceIndexLoader";
import { PageBackground } from "../../components/PageBackground";
import { LoaderHold } from "../../components/PageLoader";
import { SiteFooter } from "../../components/SiteFooter";
import { TabBar } from "../../components/TabBar";
import { UiInspector } from "../../components/UiInspector";
import { Providers } from "../../components/Providers";
import { defaultLocale, getDictionary, hasLocale, intlLocale, locales } from "../../i18n";
import { I18nProvider } from "../../i18n/I18nProvider";
import { app } from "../../resources/app";
import { dataStyle, effects, style } from "../../resources/once-ui.config";

// Once UI reads these four variables. Manrope sets titles, reading text,
// labels and the "mytrail.run" wordmark; Geist Mono only for code.
// latin-ext carries č, ć, š, ž and đ for Serbian.
const heading = Manrope({
  variable: "--font-heading",
  subsets: ["latin", "latin-ext"],
  weight: ["500", "600", "700", "800"],
  display: "swap",
});
const body = Manrope({ variable: "--font-body", subsets: ["latin", "latin-ext"], display: "swap" });
const label = Manrope({ variable: "--font-label", subsets: ["latin", "latin-ext"], display: "swap" });
const code = Geist_Mono({ variable: "--font-code", subsets: ["latin"], display: "swap" });

export function generateStaticParams() {
  return locales.map((lang) => ({ lang }));
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

// Static on purpose: routes with request-time params (review ids) can't prerender a
// layout whose metadata reads params. Pages set their own title and description.
export const metadata: Metadata = {
  title: { default: app.name, template: `%s · ${app.name}` },
  description: getDictionary(defaultLocale).meta.description,
  metadataBase: new URL(app.baseURL),
  // The share card for every page that doesn't set its own image (race covers, the about map).
  openGraph: { siteName: app.name, type: "website", images: [{ url: "/brand/share-card.png", width: 1200, height: 630, alt: app.name }] },
  twitter: { card: "summary_large_image", images: ["/brand/share-card.png"] },
};

// The root layout sits under [lang] so <html lang> and every page know the language.
export default async function RootLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  return (
    <Row
      as="html"
      lang={intlLocale[lang]}
      suppressHydrationWarning
      className={[heading.variable, body.variable, label.variable, code.variable].join(" ")}
    >
      <head>
        {/* Sets data-theme and the scheme before first paint. */}
        <ThemeInit config={style} dataStyle={dataStyle} />
      </head>
      <Providers>
        <I18nProvider lang={lang}>
          <Column as="body" background="page" fillWidth margin="0" padding="0" minHeight="100vh">
            <PageBackground effects={effects} fixed />
            {children}
            <LoaderHold />
            <ScrollToTop offset={400} position="fixed" bottom={96} right={24} zIndex={10} />
            <CookieNotice />
            {/* The footer and tab bar read the address (to hide on full-screen pages, to mark the
                current tab), so they stream in after the prerender. */}
            <Suspense fallback={null}>
              <SiteFooter />
              <TabBar />
            </Suspense>
            {/* The calendar for the header search (and Ask Summi, when app.askSummi is on). */}
            <Suspense fallback={null}>
              <RaceIndexLoader />
            </Suspense>
            {/* Hold Option to name what's under the cursor: superadmin and local dev only. */}
            <UiInspector />
          </Column>
        </I18nProvider>
      </Providers>
    </Row>
  );
}
