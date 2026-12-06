"use client";

import { Column, Row, SegmentedControl } from "@once-ui-system/core";
import { useRef, useState, type ReactNode } from "react";
import { useI18n } from "../i18n/I18nProvider";

/** The sheet's resting height: the handle, the race's name and the tabs. */
export const SHEET_PEEK = 182;

/** How far the sheet is pulled up: just the race, half the map, or nearly all of it. */
export type SheetSnap = "peek" | "half" | "full";
const HEIGHTS: Record<SheetSnap, string> = { peek: `${SHEET_PEEK}px`, half: "55%", full: "calc(100% - 3rem)" };
const ORDER: SheetSnap[] = ["peek", "half", "full"];

/**
 * Phones: a panel over the bottom of the map that pulls up. Drag the handle
 * (or tap it) to move between the snaps; picking a tab opens it at least halfway.
 */
export function RaceSheet({
  header,
  tabs,
}: {
  header: ReactNode;
  tabs: { value: string; label: string; content: ReactNode }[];
}) {
  const { t } = useI18n();
  const openFuel = typeof window !== "undefined" && window.location.hash === "#fuel-plan";
  const [snap, setSnap] = useState<SheetSnap>(openFuel ? "full" : "peek");
  const [tab, setTab] = useState(openFuel ? "fuel" : tabs[0]?.value);
  const [drag, setDrag] = useState<number | null>(null);
  const startY = useRef(0);
  const moved = useRef(false);

  const step = (by: number) => setSnap((s) => ORDER[Math.max(0, Math.min(ORDER.length - 1, ORDER.indexOf(s) + by))]);

  const handle = {
    onPointerDown: (e: React.PointerEvent) => {
      startY.current = e.clientY;
      moved.current = false;
      setDrag(0);
      e.currentTarget.setPointerCapture(e.pointerId);
    },
    onPointerMove: (e: React.PointerEvent) => {
      if (drag === null) return;
      const dy = e.clientY - startY.current;
      if (Math.abs(dy) > 6) moved.current = true;
      setDrag(dy);
    },
    onPointerUp: (e: React.PointerEvent) => {
      const dy = e.clientY - startY.current;
      setDrag(null);
      if (!moved.current) {
        // A tap: open further, or close back to the race from the top.
        setSnap((s) => (s === "full" ? "peek" : ORDER[ORDER.indexOf(s) + 1]));
        return;
      }
      if (dy < -40) step(dy < -240 ? 2 : 1);
      else if (dy > 40) step(dy > 240 ? -2 : -1);
    },
    onPointerCancel: () => setDrag(null),
  };

  return (
    <Column
      as="section"
      aria-label={t.raceMap.sheet}
      position="absolute"
      left="0"
      right="0"
      bottom="0"
      zIndex={3}
      background="surface"
      borderTop
      topRadius="l"
      shadow="l"
      overflow="hidden"
      style={{
        height: drag === null ? HEIGHTS[snap] : `calc(${HEIGHTS[snap]} - ${drag}px)`,
        maxHeight: "calc(100% - 3rem)",
        minHeight: `${SHEET_PEEK}px`,
        transition: drag === null ? "height 0.25s ease" : "none",
      }}
    >
      {/* The handle: drag it, or tap to open further. */}
      <Row
        as="button"
        type="button"
        fillWidth
        horizontal="center"
        paddingTop="8"
        paddingBottom="4"
        cursor="interactive"
        aria-label={snap === "full" ? t.raceMap.sheetClose : t.raceMap.sheetOpen}
        aria-expanded={snap !== "peek"}
        style={{ touchAction: "none", border: 0, background: "none" }}
        {...handle}
      >
        <Row width="40" height="4" radius="full" background="neutral-alpha-strong" />
      </Row>
      {header}
      <Row paddingX="16" paddingBottom="12">
        <SegmentedControl
          fillWidth
          compact
          aria-label={t.raceMap.sheet}
          value={tab}
          onValueChange={(v) => {
            setTab(v);
            if (snap === "peek") setSnap("half");
          }}
          buttons={tabs.map((x) => ({ value: x.value, label: x.label }))}
        />
      </Row>
      <Column flex={1} minHeight="0" overflowY="auto" borderTop>
        {tabs.find((x) => x.value === tab)?.content}
      </Column>
    </Column>
  );
}
