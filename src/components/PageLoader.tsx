"use client";

import { Column, Row } from "@once-ui-system/core";
import { useEffect, useRef, useState } from "react";
import { useI18n } from "../i18n/I18nProvider";

/**
 * What every page shows while it loads: the header's place, then the running
 * trail runner in the middle of the screen. Light and dark have their own
 * file (ink on chalk, chalk on warm black). The SVG holds still for people
 * who ask for reduced motion.
 *
 * Fast pages would swap the runner out before he finishes a stride, so the
 * runner itself lives in <LoaderHold>, mounted once in the layout: the loading
 * screen tells it when it starts and ends, and it keeps him on screen for at
 * least HOLD_MS, then fades him out. One image the whole time, so his stride
 * never restarts.
 */

/** One and a half strides (the SVG's cycle is 840 ms). */
const HOLD_MS = 1200;
const FADE_MS = 200;
const EVENT = "mytrails:page-loader";

/**
 * A bar the height of the header. The real TopBar reads the address, which
 * stalls Next.js when it pre-renders a loading screen, so the bar only holds its place.
 */
function Header() {
  return <Row fillWidth height="56" minHeight="56" background="page" />;
}

function Runner() {
  return (
    <>
      {(["light", "dark"] as const).map((scheme) => (
        <Column key={scheme} showIn={scheme} center>
          {/* A plain img: the SVG animates itself, and the image optimiser doesn't take SVGs. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/brand/runner-loader-${scheme}.svg`} alt="" width={160} height={160} />
        </Column>
      ))}
    </>
  );
}

export function PageLoader() {
  const { t } = useI18n();
  // Before the page hydrates (first load) the runner shows here; after that, LoaderHold draws him on top.
  useEffect(() => {
    window.dispatchEvent(new CustomEvent(EVENT, { detail: "start" }));
    return () => {
      window.dispatchEvent(new CustomEvent(EVENT, { detail: "end" }));
    };
  }, []);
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
        <Runner />
      </Column>
    </>
  );
}

/** Keeps the runner on screen a little longer than the loading screen itself. Mount once, in the layout. */
export function LoaderHold() {
  const [phase, setPhase] = useState<"hidden" | "shown" | "fading">("hidden");
  const startedAt = useRef(0);
  const timers = useRef<number[]>([]);

  useEffect(() => {
    const clear = () => {
      timers.current.forEach((id) => window.clearTimeout(id));
      timers.current = [];
    };
    const onEvent = (e: Event) => {
      const kind = (e as CustomEvent<string>).detail;
      if (kind === "start") {
        clear();
        startedAt.current = performance.now();
        setPhase("shown");
        return;
      }
      const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const left = still ? 0 : Math.max(0, HOLD_MS - (performance.now() - startedAt.current));
      timers.current.push(
        window.setTimeout(() => setPhase("fading"), left),
        window.setTimeout(() => setPhase("hidden"), left + FADE_MS),
      );
    };
    window.addEventListener(EVENT, onEvent);
    return () => {
      window.removeEventListener(EVENT, onEvent);
      clear();
    };
  }, []);

  if (phase === "hidden") return null;
  return (
    <Column
      position="fixed"
      top="0"
      left="0"
      fill
      center
      background="page"
      zIndex={1}
      paddingTop="56"
      aria-hidden
      style={{ opacity: phase === "fading" ? 0 : 1, transition: `opacity ${FADE_MS}ms ease-out` }}
    >
      <Runner />
    </Column>
  );
}
