"use client";

import { Column, Row, SegmentedControl } from "@once-ui-system/core";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useI18n } from "../i18n/I18nProvider";

/** The sheet's resting height: the handle, the race's name and the tabs. */
export const SHEET_PEEK = 156;

/** How far the sheet is pulled up: just the race, half the map, or nearly all of it. */
export type SheetSnap = "peek" | "half" | "full";
const HEIGHTS: Record<SheetSnap, string> = { peek: "auto", half: "55%", full: "calc(100% - 3rem)" };
const ORDER: SheetSnap[] = ["peek", "half", "full"];

/**
 * Phones: a panel over the bottom of the map that pulls up. Drag the handle
 * (or tap it) to move between the snaps; picking a tab opens it at least halfway.
 */
export function RaceSheet({
  header,
  tabs,
  tab: controlledTab,
  onTabChange,
  snap: controlledSnap,
  onSnapChange,
  scrollKey,
}: {
  header: ReactNode;
  tabs: { value: string; label: string; content: ReactNode }[];
  tab?: string;
  onTabChange?: (tab: string) => void;
  snap?: SheetSnap;
  onSnapChange?: (snap: SheetSnap) => void;
  /** Incrementing this scrolls the active tab back to the top. */
  scrollKey?: number;
}) {
  const { t } = useI18n();
  const openFuel = typeof window !== "undefined" && window.location.hash === "#fuel-plan";
  const [internalSnap, setInternalSnap] = useState<SheetSnap>(openFuel ? "full" : "peek");
  const [internalTab, setInternalTab] = useState(openFuel ? "fuel" : tabs[0]?.value);
  const snap = controlledSnap ?? internalSnap;
  const tab = controlledTab ?? internalTab;
  const setSnap = (next: SheetSnap | ((prev: SheetSnap) => SheetSnap)) => {
    const resolved = typeof next === "function" ? next(snap) : next;
    if (onSnapChange) onSnapChange(resolved);
    else setInternalSnap(resolved);
  };
  const setTab = (next: string) => {
    if (onTabChange) onTabChange(next);
    else setInternalTab(next);
  };
  const [drag, setDrag] = useState<number | null>(null);
  const startY = useRef(0);
  const moved = useRef(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
  }, [tab, scrollKey]);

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

  const collapsed = snap === "peek" && drag === null;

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
        height: drag === null ? HEIGHTS[snap] : `calc(${snap === "peek" ? `${SHEET_PEEK}px` : HEIGHTS[snap]} - ${drag}px)`,
        maxHeight: "calc(100% - 3rem)",
        transition: drag === null ? "height 0.25s ease" : "none",
      }}
    >
      {/* The handle: drag it, or tap to open further. */}
      <Row
        as="button"
        type="button"
        className="sheet-handle"
        fillWidth
        horizontal="center"
        paddingTop="12"
        paddingBottom="8"
        cursor="interactive"
        aria-label={snap === "full" ? t.raceMap.sheetClose : t.raceMap.sheetOpen}
        aria-expanded={snap !== "peek"}
        style={{ position: "relative", touchAction: "none", border: 0, background: "none" }}
        {...handle}
      >
        <Row width="40" height="4" radius="full" background="neutral-alpha-strong" />
      </Row>
      {header}
      <Row paddingX="16" paddingBottom="12">
        <SegmentedControl
          fillWidth
          aria-label={t.raceMap.sheet}
          value={tab}
          onValueChange={(v) => {
            setTab(v);
            if (scrollRef.current) scrollRef.current.scrollTop = 0;
            if (snap === "peek") setSnap("half");
          }}
          buttons={tabs.map((x) => ({ value: x.value, label: x.label, size: "l" as const }))}
        />
      </Row>
      <Column
        ref={scrollRef}
        flex={1}
        minHeight="0"
        overflowY="auto"
        borderTop
        hide={collapsed}
        style={{ overscrollBehaviorY: "contain" }}
      >
        {tabs.find((x) => x.value === tab)?.content}
      </Column>
    </Column>
  );
}
