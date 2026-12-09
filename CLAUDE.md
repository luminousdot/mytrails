# mytrail.run (repo: mytrails)

Trail race calendar for SE Europe. Next.js (App Router) + Once UI (`@once-ui-system/core`), race data crawled from ITRA with Crawl4AI.

Brand name since 6 Dec 2026: **mytrail.run**, lowercase with the dot (renamed from My Trails because an Android app called MyTrails exists). Live at https://www.getmytrail.run (Vercel project `mytrails`; the apex redirects to www, and mytrails-nu.vercel.app still works). `NEXT_PUBLIC_SITE_URL` in Vercel production sets canonical links, social cards and structured data.

## Layout

- `src/` — Next.js app (Once UI). Pages live under `src/app/[lang]/` (`/sr` default, `/en`); `src/proxy.ts` sends bare paths to a language. Data layer in `src/lib/`, the UI never reads JSON directly.
- `src/i18n/` — `en.ts` (keys) and `sr.ts` (Serbian, Latin script), `plural()` for Serbian's three forms, `localePath()` for links.
- `crawler/` — Python (uv). `itra_crawl.py` (Crawl4AI) → `data/sources/itra.json`; `mountain_race.py` (mountain-race.rs series JSON; `--all` for every series, default WST) → `data/sources/mountain-race.json`; `merge.py` combines them into `data/races.json`.
- `data/races.json` — the race dataset the app reads. Never edit by hand; rerun `merge.py`.
- `docs/superpowers/specs/`, `docs/superpowers/plans/` — specs and plans.

## Commands

- `npm run dev -- -p 3107` — app on http://localhost:3107 (port 3000 is taken on this Mac)
- `npm run build` — production build
- `cd crawler && uv sync && uv run crawl4ai-setup` — first-time crawler setup
- `cd crawler && uv run itra_crawl.py && uv run mountain_race.py --all && uv run merge.py && uv run gpx.py && uv run merge.py` — refresh all race data
- Elevation profiles: drop a track at `public/gpx/<race slug>.gpx`, then `uv run gpx.py --local-only && uv run merge.py`
- `node --env-file-if-exists=.env.local scripts/unsplash-photos.mjs` — pick an Unsplash photo per race town into `data/place-photos.json` (needs `UNSPLASH_ACCESS_KEY`)
- `npm run lint` / `npx once-ui-validate-ai-code src/**/*.tsx` — checks

## Rules

- **The current race data is the demo dataset** (ITRA crawled 27 Nov 2026, every mountain-race.rs series 3 Dec 2026: `data/races.json`, `data/sources/`, `data/profiles/`, `public/gpx/`). Keep it as is: don't re-run the crawlers or `merge.py` unless Vlada asks.
- **Every UI string goes in `src/i18n/en.ts` and `sr.ts`**, never inline; every internal link goes through `localePath(lang, …)`. Race data (names, descriptions) is not translated.
- Once UI components only; no Tailwind, no other UI kit. Read `node_modules/@once-ui-system/core/AGENTS.md` before writing UI.
- **Brand** (since 9 Dec 2026, taken from the foo redesign): mountain mark from the Figma file "BetaBlok", page Logo (node 26:3950); marks live in `public/brand/`. Once UI theme in `src/resources/once-ui.config.ts`: mint neutrals, aqua brand and accent, chalk `#F4F1EA` / warm black `#141413` pages, dark by default. **Manrope** for titles, body and the wordmark (set in `src/app/[lang]/layout.tsx`). **No component borders**: separation comes from surface tone and spacing, and fields need a visible background and focus ring instead. **No red, orange or blue** anywhere, including distance colours, chart lines and notes (red only for real form errors). The mountain mark keeps olive `#6F7046` and sage `#9BAA8E`.
- **Cover images** (since 9 Dec 2026): our map with the course first, then a high-quality Unsplash photo of the place, then our map with the mark. A race's official visuals (ITRA/website photo, logo) are low quality: only avatars and card covers, never heroes or full-width panels (`RaceCover big`).
- Never use JetBrains Mono. Check every screen in light and dark.
- `trail-os` is a reference for ideas only; don't copy its code.
