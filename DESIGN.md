---
name: mytrail.run
description: Trail and mountain race calendar for Southeast Europe, Serbia first
theme:
  config: src/resources/once-ui.config.ts
  neutral: "Once UI mint"
  brand: "Once UI aqua"
  accent: "Once UI aqua"
  page-light: "#F4F1EA"
  page-dark: "#141413"
  default: dark
  solid: "color, glow"
  surface: translucent
  borders: none (removed in custom.css)
  scaling: "110"
mark:
  olive: "#6F7046"
  sage: "#9BAA8E"
typography:
  all: "Manrope, sans-serif (titles, body, labels, wordmark)"
  code: "Geist Mono, monospace"
---

# Design System: mytrail.run

Adopted 9 Dec 2026 from the foo redesign, replacing the sand theme (4 Dec) and the earlier "Trail Blaze" orange. The sand palette is still selectable in the account menu (Colours: Aqua / Sand, `palettes` in the config) so the two can be compared; every screen should work in both.

## Overview

A calm, dark-first calendar: warm black (or chalk) pages, translucent mint-grey panels, and aqua only where it marks the way: the primary action, the current choice, links, a race's date. Few colours. Content is plain and sturdy; numbers read first.

The system is Once UI, configured rather than overridden (`src/resources/once-ui.config.ts`). Light and dark are both first-class and every screen is checked in both, and at phone width.

Imagery is real or functional only: an organiser's race photo, a map of the start area, an elevation profile from a GPX track. Nothing decorative stands in for course detail.

## Colors

- **Aqua** is the brand and the accent: primary buttons, selected states, links, the date block, highlights in headlines.
- **Mint neutrals** carry everything else: panels, text in three weights (strong, medium, weak).
- **Pages:** chalk `#F4F1EA` by day, warm black `#141413` by night, with a soft aqua glow and dots fading from the top (`effects` in the config).
- **No red, orange or blue.** That includes distance colours, map pins, calendar blocks, chart lines, the elevation profile's steep sections and notes/warnings. Red is kept only for real form errors (invalid or missing input).
- **Distance groups** (Short under 20 km, Half 20–34, Marathon 35–44, Long 45–79, Ultra 80+) are one aqua scale that gets stronger with distance, always shown with their label.
- **Notes and warnings** use a neutral surface with an aqua icon, never the warning/danger fills.
- The mountain mark keeps olive `#6F7046` and sage `#9BAA8E`.

## Typography

- **Manrope** everywhere: display, headings, body, labels and the wordmark. Weights 500–800 for titles.
- **Geist Mono** only for code. Never JetBrains Mono.
- Tables and number rows use tabular figures (`data-tabular`, set in `custom.css`).
- No eyebrow labels above headings; context goes in the line under the title.

## Borders, elevation and depth

- **No component borders.** Panels, cards, fields and menus are separated by surface tone and spacing.
- Because there are no borders, fields and controls must still be clearly visible: a filled field background that contrasts with its panel (at least 3:1 against the page for the field boundary), and a visible aqua focus ring for keyboard users.
- Menus and dialogs have solid backgrounds over maps and content.

## Shapes

Conservative corners: `radius-l` for panels, cards and maps, `radius-m` for the date block, `radius-full` for pins and distance dots.

## Layout

- Page width `maxWidth="l"`, 24px side padding, centred.
- Results come in four views: List (default), Cards, Calendar (month, week, day), Map.
- Phones: a bottom tab bar; search and the view switch stay visible, other filters open in a bottom sheet.
- Race page: map-first for races with a GPX (left: info and distances, middle: full-height map, bottom: elevation profile linked to the map, right: fuel plan and photos); races without a GPX keep the classic page.
- The home hero (race list next to a map) is due for a redesign.

## Do's and Don'ts

- **Do** use Once UI components and tokens only; read `node_modules/@once-ui-system/core/AGENTS.md` before writing UI.
- **Do** keep aqua for things that mark the way.
- **Do** show real course data first: distance, climb, profile, ITRA points.
- **Do** check every screen in light and dark, and at phone width.
- **Don't** use red, orange or blue, or Once UI's `info`, `warning` and `danger` tones for decoration.
- **Don't** add borders back to components.
- **Don't** use stock photos or drawn placeholders as if they were the race.
- **Don't** put a small label above a heading.
