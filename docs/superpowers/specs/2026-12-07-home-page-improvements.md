# Home Page Improvements

**Branch:** `foobar`  
**Date:** 2026-12-07  
**Status:** Round 1 merged (1–4, 6). Round 2 pending (5 — PageTabs, Skeleton).

---

## Background

The home page went straight from the hero to a full race explorer with 100+ races. A first-time visitor had to interact with filters before seeing any value. This spec covers six targeted improvements, implemented in two rounds to manage scope.

---

## Round 1 — Implemented

### 1. Stat tiles (`HomeStats`)

**Component:** `StatTile` / `StatTiles` from `@once-ui-system/core`  
**File:** `src/components/HomeStats.tsx`

A strip of four key figures rendered immediately below the hero, before any filter UI:

| Tile | Value | Icon |
|---|---|---|
| Races | Total race count | `calendar` |
| Countries | Unique countries | `globe` |
| Series | Active series count | `trophy` — links to `/series` |
| Course maps | Races with a full GPX course | `mountains` |

Computed server-side in `page.tsx`; `courseCount` comes from `getCourseRaces()`. Uses `StatTiles columns={4}` which collapses to 3 on tablet and 2 on phone. `size="s"` keeps the strip compact — it is context, not the main content.

**i18n keys added:** `landing.statCourses` (en + sr).

---

### 2. Series strip (`HomeSeriesStrip`)

**Component:** `SmartLink`, `Row`, `Column`, `Text`, `Heading` from `@once-ui-system/core`  
**File:** `src/components/HomeSeriesStrip.tsx`

A labelled row of series pills between the stat tiles and the race explorer. Each pill links directly to `/series/[slug]`. When a series has a `logo_url` it shows a 20×20 logo; otherwise text only. A "Race series →" link in the section header goes to the full series index.

Renders only when `series.length > 0`. Series data comes from `getRaces()` which is already called in `page.tsx`.

**i18n keys added:** `landing.seriesStripTitle`, `landing.seriesStripLead` (en + sr).

---

### 3. Scroller for swipeable race cards

**Component:** `Scroller` from `@once-ui-system/core`  
**File:** `src/components/RaceCards.tsx`

Replaces the hand-rolled `overflowX: auto` + `scrollSnapType` row on mobile with Once UI's `Scroller` in track mode (`draggable`). The desktop grid is unchanged. The Scroller:

- Is hidden on tablet/desktop (`hide`, `s={{ hide: false }}`).
- Uses `tile={{ width: "82%" }}` so the next card is partially visible, signalling that the row continues.
- Has built-in edge fades and previous/next buttons (hidden on touch, available as keyboard targets).
- Bleed margins pull it to the page edge (`marginInline: calc(-1 * var(--static-space-24))`), matching the grid's visual width.

---

### 4. ScrollToTop

**Component:** `ScrollToTop` from `@once-ui-system/blocks`  
**File:** `src/app/[lang]/layout.tsx`

Added globally in the root layout. Appears after 400 px of scroll. Positioned `fixed` at `bottom: 96, right: 24` — above the mobile TabBar (which is ~64 px tall). Invisible on pages where the content is short.

---

## Round 2 — Pending

### 5. PageTabs for the four explorer views

**Component:** `PageTabs` from `@once-ui-system/core`  
**Goal:** Give each of the four calendar views (list, cards, map, calendar) its own URL — `/?view=list`, `/?view=cards`, `/?view=map`, `/?view=calendar` — so they are shareable and the browser back button works correctly.

**Current behaviour:** `RaceExplorer` reads and writes `view` to localStorage via `saveView()`. It is a purely client-side `SegmentedControl`. Navigating away and back resets to the saved preference, but the URL never changes.

**Planned change:**
- Replace the `SegmentedControl` view toggle with `PageTabs` whose `href` values carry `?view=`.
- Read `view` from `searchParams` in `RaceExplorer` (or its parent `Suspense` boundary) instead of localStorage.
- Keep the localStorage write for the initial default on first visit (no `?view` param).
- The map view's full-screen page (`/races/[slug]/map`) is unaffected.

**Files to touch:** `src/components/RaceExplorer.tsx`, `src/app/[lang]/page.tsx`.

---

### 6. Skeleton placeholders in the race explorer

**Component:** `Skeleton` from `@once-ui-system/core`  
**Goal:** Replace the full-page `<Loading />` spinner inside the `<Suspense>` boundary around `RaceExplorer` with layout-preserving skeleton rows, so the page does not shift when the data arrives.

**Planned change:**
- Create `RaceListSkeleton` — a `Table`-shaped block of `Skeleton` rows matching the list view's column widths.
- Pass it as the `fallback` to the `<Suspense>` in `page.tsx`.
- On the cards view, use `Skeleton` blocks at the card's aspect ratio.

**Files to touch:** `src/app/[lang]/loading.tsx`, `src/app/[lang]/page.tsx`, new `src/components/RaceListSkeleton.tsx`.

---

## Page structure after both rounds

```
TopBar
RaceHeader (hero + course map)
  └─ HomeStats          ← Round 1
  └─ HomeSeriesStrip    ← Round 1
  └─ RaceExplorer
       └─ PageTabs      ← Round 2
       └─ [view]
  └─ LandingShowcase
LandingNewsletter
ScrollToTop             ← Round 1
```
