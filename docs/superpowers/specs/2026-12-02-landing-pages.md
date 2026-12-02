# Landing pages: categories and organisers

**Decision (2 Dec 2026):** the race calendar stays the home page. Landing pages sit around it: category pages for discovery and search, and a fuller organiser page. An about page comes later.

## Why

- Runners arrive from search and social links and want races at once; a marketing page in front of the calendar slows them down.
- Search traffic in the region lands on category pages (spisaktrka.com, see `docs/competitor-map.md`). Already listed in `2026-11-27-feature-ideas.md`.
- `/organizers` works but only tells organisers *how* to list a race, not *why*.

## 1. Category pages

One page per way runners browse. Every page is a filtered calendar with its own hero, intro and SEO, built from what already exists (`getRaces`, `matches`, `RaceCards` / `RaceList`, `RaceMap`).

### Routes

Under the existing `[lang]` segment, English path words in both languages (as `/sr/organizers` today):

| Route | Pages | Filter |
|---|---|---|
| `/[lang]/distance/[bucket]` | short, marathon, long, ultra | `raceBucket(race)` |
| `/[lang]/country/[code]` | one per country with enough races | `race.country_code` |
| `/[lang]/series/[slug]` | one per series with enough races | `race.series` |
| `/[lang]/steep` | one | any distance with at least 70 m of climb per km |

Not under `/races/…`, which holds race slugs and would collide.

**Thin pages are not generated.** A page needs at least 3 upcoming races; below that, `generateStaticParams` leaves it out and the route returns 404. With today's data (103 races) that gives:

- distance: short 28, marathon 20, long 32, ultra 23 (approximate, from the longest distance)
- countries: 13 of 14 (Bosnia and Herzegovina has 1); Serbia has 10
- series: none yet (WST has 1 race in the dataset), so the route ships with no pages and fills as organisers tag races
- steep: 19

"Steep" is our own label, not "skyrunning": that term has a formal definition we don't check.

### Page anatomy

1. **Hero**: the same full-width photo fade as the home page, using the cover of the next race in the category that has a real photo (39 of 103 have one); the drawn cover otherwise. Title and one-line lead from the dictionary.
2. **Facts strip**: one bordered row of real numbers from the data only: races, countries, next start date, and for distance pages the range of climb. No invented numbers.
3. **Intro**: two or three sentences per category, written in `en.ts` and `sr.ts` (what the category means, who it suits). Distance pages state the bucket's km range from `bucketOf`.
4. **Races**: upcoming races as cards, with the list view toggle; past races at the end under "Next edition expected in <month>" (from last year's date).
5. **Map** of the category's races.
6. **Related categories**: chips linking to the neighbouring categories (the other distances, the countries next door).

### Discovery

- Home page: a "Browse by" row of chips (distances, top countries, steep) under the hero.
- Race page: its country, distance and series tags link to their category pages.
- Footer: country and distance links.

### SEO

- `generateMetadata` per page in the page's language: "Ultra trail races in Southeast Europe 2027" / "Ultra trail trke u jugoistočnoj Evropi 2027", with the race count in the description.
- `hreflang` alternates `/sr/…` and `/en/…`, as the other pages.
- JSON-LD `ItemList` of `SportsEvent` for the races on the page.
- All pages in a `sitemap.ts` (the app has none yet; add one with the races and categories).

## 2. Organiser page

Keep what `/[lang]/organizers` has (claim search, add a race, the three steps) and add above it:

1. **Hero**: "Your race, in front of runners across the region", lead, and the two actions already on the page (claim / add) as buttons.
2. **What you get**: four tiles with icons, each true today: a race page with every distance; the elevation profile from your GPX; ITRA points and links shown next to your course; the page in Serbian and English. A fifth tile, results and rankings, appears only once that feature ships.
3. **Example race page**: a screenshot-style preview of a real race page with a profile (one of the 7 with GPX), linking to it.
4. **FAQ**: is it free; who can claim a race; how long review takes; where the listed data came from; how to fix something wrong.

No testimonials, organiser counts or partner logos until they are real (`PRODUCT.md`).

## Out of scope

- About page (next, separately).
- Runner accounts and the Planner-style season plan (parked).
- Re-running the crawlers for more data.

## Checks

`npm run typecheck`, `npm run build`, then each new page in `/sr` and `/en`, light and dark, desktop and phone.
