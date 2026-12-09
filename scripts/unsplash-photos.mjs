// Picks a landscape photo from Unsplash for every town a race starts in and
// writes data/place-photos.json, which src/lib/place-photos.ts reads.
//
//   node --env-file-if-exists=.env.local scripts/unsplash-photos.mjs [--refresh]
//
// Needs UNSPLASH_ACCESS_KEY (unsplash.com/oauth/applications). Towns already in
// the file are skipped unless --refresh; a town with no good result is stored
// as null, so the site falls back to the map. Demo-mode apps get 50 requests an
// hour, so a long run may stop early: run it again later and it carries on.

import { readFile, writeFile } from "node:fs/promises";

const KEY = process.env.UNSPLASH_ACCESS_KEY;
if (!KEY) {
  console.error("UNSPLASH_ACCESS_KEY is not set (add it to .env.local).");
  process.exit(1);
}
const refresh = process.argv.includes("--refresh");
const UTM = "utm_source=mytrail.run&utm_medium=referral";
const OUT = new URL("../data/place-photos.json", import.meta.url);

// Same as fold() in src/lib/race-utils.ts.
const fold = (s) => s.toLowerCase().replace(/đ/g, "dj").normalize("NFD").replace(/[̀-ͯ]/g, "");

const { races } = JSON.parse(await readFile(new URL("../data/races.json", import.meta.url), "utf8"));
const photos = JSON.parse(await readFile(OUT, "utf8").catch(() => "{}"));

const places = new Map();
for (const r of races) {
  if (!r.city) continue;
  places.set(fold(`${r.city}, ${r.country}`), { city: r.city, country: r.country });
}

async function api(path) {
  const res = await fetch(`https://api.unsplash.com${path}`, {
    headers: { Authorization: `Client-ID ${KEY}`, "Accept-Version": "v1" },
  });
  if (res.status === 403 || res.status === 429) throw new Error("rate limit");
  if (!res.ok) throw new Error(`${res.status} ${await res.text()}`);
  return res.json();
}

/** The best landscape result for a query, or null. Wide, large photos only. */
async function search(query) {
  const q = new URLSearchParams({ query, orientation: "landscape", per_page: "10", content_filter: "high" });
  const { results } = await api(`/search/photos?${q}`);
  return results.find((p) => p.width >= 3000 && p.width / p.height >= 1.3) ?? null;
}

let done = 0;
try {
  for (const [key, { city, country }] of places) {
    if (!refresh && key in photos) continue;
    // The town on its own first, then with "mountains": never the whole
    // country, which would put the same generic photo on unrelated races.
    const photo = (await search(`${city} ${country}`)) ?? (await search(`${city} mountains`));
    if (photo) {
      // Unsplash counts a download when an app uses a photo.
      await api(new URL(photo.links.download_location).pathname + new URL(photo.links.download_location).search);
      photos[key] = {
        url: photo.urls.raw,
        color: photo.color ?? undefined,
        alt: photo.alt_description ?? undefined,
        photographer: photo.user.name,
        profile: `${photo.user.links.html}?${UTM}`,
        link: `${photo.links.html}?${UTM}`,
      };
    } else {
      photos[key] = null;
    }
    done++;
    console.log(`${photo ? "✓" : "–"} ${city}, ${country}`);
  }
} catch (e) {
  console.warn(`Stopped early: ${e.message}. Run again later to carry on.`);
}

const sorted = Object.fromEntries(Object.entries(photos).sort(([a], [b]) => a.localeCompare(b)));
await writeFile(OUT, JSON.stringify(sorted, null, 2) + "\n");
const found = Object.values(sorted).filter(Boolean).length;
console.log(`Looked up ${done} towns. ${found} of ${places.size} towns have a photo.`);
