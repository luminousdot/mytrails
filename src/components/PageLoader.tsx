"use client";

import { Column, Row } from "@once-ui-system/core";
import { useI18n } from "../i18n/I18nProvider";

/**
 * What every page shows while it loads: the header's place, then the running
 * trail runner in the middle of the screen. Light and dark have their own
 * file (ink on chalk, chalk on warm black). The SVG holds still for people
 * who ask for reduced motion.
 */

/**
 * A bar the height of the header. The real TopBar reads the address, which
 * stalls Next.js when it pre-renders a loading screen, so the bar only holds its place.
 */
function Header() {
  return <Row fillWidth height="56" minHeight="56" background="page" />;
}

export function PageLoader() {
  const { t } = useI18n();
  return (
    <>
      <Header />
      <Column
        fillWidth
        center
        style={{ minHeight: "calc(100vh - 56px)" }}
        role="status"
        aria-busy="true"
        aria-label={t.states.loadingPage}
      >
        {(["light", "dark"] as const).map((scheme) => (
          <Column key={scheme} showIn={scheme} center>
            {/* A plain img: the SVG animates itself, and the image optimiser doesn't take SVGs. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/brand/runner-loader-${scheme}.svg`} alt="" width={160} height={160} />
          </Column>
        ))}
      </Column>
    </>
  );
}

