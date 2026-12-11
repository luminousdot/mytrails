// The shoe finder's shortlist and its matching. Specs are men's sizes, from
// lab measurements (RunRepeat) where we found them, else the reviewer's or
// brand's numbers; `source` says where each came from. Ratings (1–5) are our
// editorial reading of those reviews, not lab values. Checked 11 Dec 2026.
// Pure, no imports: the page, the tests and Node all read this file.

export type Terrain = "smooth" | "mixed" | "technical" | "mud";
export type Distance = "short" | "long" | "ultra";
export type Feel = "cushioned" | "balanced" | "ground";
export type DropPref = "low" | "mid" | "high" | "any";
export type Priority = "light" | "stable" | "roomy" | "value";

export type Ratings = {
  grip: number;
  mud: number;
  protection: number;
  cushion: number;
  stability: number;
  /** Comfort on roads and gravel between trails. */
  road: number;
  roomy: number;
  value: number;
};

export type Shoe = {
  id: string;
  brand: string;
  model: string;
  weightG: number;
  heelMm: number;
  foreMm: number;
  dropMm: number;
  lugMm?: number;
  ratings: Ratings;
  source: string;
};

const r = (grip: number, mud: number, protection: number, cushion: number, stability: number, road: number, roomy: number, value: number): Ratings =>
  ({ grip, mud, protection, cushion, stability, road, roomy, value });

const RR = "RunRepeat lab";
const BITR = "Believe in the Run";

export const SHOES: Shoe[] = [
  { id: "hoka-speedgoat-7", brand: "HOKA", model: "Speedgoat 7", weightG: 281, heelMm: 37.7, foreMm: 30.3, dropMm: 7.4, lugMm: 4.5, ratings: r(4, 3, 4, 4, 3, 3, 2, 3), source: RR },
  { id: "salomon-speedcross-6", brand: "Salomon", model: "Speedcross 6", weightG: 296, heelMm: 36.5, foreMm: 22.4, dropMm: 14.1, lugMm: 5.8, ratings: r(4, 5, 3, 3, 2, 1, 2, 3), source: RR },
  { id: "merrell-agility-peak-6", brand: "Merrell", model: "Agility Peak 6", weightG: 278, heelMm: 36.1, foreMm: 24.6, dropMm: 11.5, lugMm: 5, ratings: r(5, 4, 4, 3, 4, 2, 3, 4), source: RR },
  { id: "altra-lone-peak-9", brand: "Altra", model: "Lone Peak 9", weightG: 309, heelMm: 23.3, foreMm: 23.3, dropMm: 0, lugMm: 3.8, ratings: r(3, 3, 3, 2, 3, 3, 5, 4), source: RR },
  { id: "saucony-peregrine-16", brand: "Saucony", model: "Peregrine 16", weightG: 278, heelMm: 31.7, foreMm: 26.9, dropMm: 4.8, lugMm: 3.5, ratings: r(4, 2, 3, 3, 3, 3, 3, 4), source: RR },
  { id: "la-sportiva-bushido-3", brand: "La Sportiva", model: "Bushido III", weightG: 291, heelMm: 19, foreMm: 13, dropMm: 6, lugMm: 4, ratings: r(5, 3, 5, 1, 5, 1, 1, 3), source: "iRunFar" },
  { id: "brooks-cascadia-20", brand: "Brooks", model: "Cascadia 20", weightG: 306, heelMm: 38, foreMm: 32, dropMm: 6, ratings: r(3, 3, 4, 4, 4, 3, 3, 4), source: BITR },
  { id: "salomon-genesis-2", brand: "Salomon", model: "Genesis 2", weightG: 264, heelMm: 34, foreMm: 26, dropMm: 8, ratings: r(4, 4, 4, 3, 4, 2, 2, 4), source: BITR },
  { id: "scott-kinabalu-trail", brand: "Scott", model: "Kinabalu Trail", weightG: 250, heelMm: 37, foreMm: 29, dropMm: 8, lugMm: 4, ratings: r(4, 3, 3, 4, 3, 3, 3, 4), source: BITR },
  { id: "norda-000", brand: "Norda", model: "000", weightG: 292, heelMm: 26, foreMm: 21, dropMm: 5, ratings: r(5, 3, 5, 2, 4, 2, 2, 1), source: BITR },
  { id: "norda-055", brand: "Norda", model: "055", weightG: 298, heelMm: 38, foreMm: 31, dropMm: 7, ratings: r(4, 3, 4, 5, 3, 3, 3, 1), source: BITR },
  { id: "hoka-tecton-x-4", brand: "HOKA", model: "Tecton X 4", weightG: 261, heelMm: 40, foreMm: 35, dropMm: 5, ratings: r(3, 2, 3, 5, 3, 4, 2, 2), source: BITR },
  { id: "salomon-slab-ultra-glide-2", brand: "Salomon", model: "S/Lab Ultra Glide 2", weightG: 295, heelMm: 41, foreMm: 35, dropMm: 6, ratings: r(4, 3, 4, 5, 3, 3, 2, 2), source: BITR },
  { id: "asics-metafuji-trail-2", brand: "ASICS", model: "Metafuji Trail 2", weightG: 255, heelMm: 41.5, foreMm: 36.5, dropMm: 5, lugMm: 3.2, ratings: r(2, 1, 2, 5, 2, 5, 2, 2), source: BITR },
  { id: "adidas-agravic-speed-2", brand: "adidas Terrex", model: "Agravic Speed 2", weightG: 230, heelMm: 35, foreMm: 27, dropMm: 8, ratings: r(4, 3, 2, 3, 3, 3, 2, 4), source: BITR },
  { id: "kiprun-kipsummit-max", brand: "Kiprun", model: "Kipsummit Max", weightG: 280, heelMm: 38, foreMm: 32, dropMm: 6, ratings: r(3, 3, 3, 4, 3, 3, 3, 5), source: BITR },
  { id: "kiprun-kipsummit-race", brand: "Kiprun", model: "Kipsummit Race", weightG: 247, heelMm: 39, foreMm: 33, dropMm: 6, ratings: r(4, 3, 3, 4, 3, 3, 2, 3), source: BITR },
  { id: "nnormal-cadi", brand: "Nnormal", model: "Cadi", weightG: 270, heelMm: 35, foreMm: 29, dropMm: 6, ratings: r(3, 2, 3, 4, 3, 4, 3, 3), source: BITR },
  { id: "salomon-aero-glide-4-grvl", brand: "Salomon", model: "Aero Glide 4 GRVL", weightG: 270, heelMm: 41, foreMm: 33, dropMm: 8, lugMm: 2.3, ratings: r(2, 1, 2, 5, 3, 5, 3, 4), source: BITR },
  { id: "new-balance-hierro-9", brand: "New Balance", model: "Fresh Foam X Hierro v9", weightG: 309, heelMm: 37.3, foreMm: 33.1, dropMm: 4.2, lugMm: 3.3, ratings: r(3, 3, 3, 4, 5, 3, 4, 4), source: RR },
  { id: "icebug-jarv-rb9x", brand: "Icebug", model: "Järv RB9X", weightG: 329, heelMm: 37, foreMm: 31, dropMm: 6, lugMm: 5, ratings: r(5, 5, 4, 3, 4, 2, 3, 3), source: RR },
  { id: "brooks-cascadia-elite", brand: "Brooks", model: "Cascadia Elite", weightG: 267, heelMm: 40, foreMm: 34, dropMm: 6, ratings: r(4, 3, 4, 5, 3, 3, 2, 1), source: BITR },
];

export type Answers = { terrain: Terrain; distance: Distance; feel: Feel; drop: DropPref; priority: Priority };

export type Reason = "grip" | "mud" | "protection" | "cushion" | "ground" | "light" | "stable" | "roomy" | "value" | "road" | "drop";

/** 1 for the lightest shoe in the list, 0 for the heaviest. */
function lightness(g: number): number {
  const ws = SHOES.map((s) => s.weightG);
  const lo = Math.min(...ws);
  const hi = Math.max(...ws);
  return (hi - g) / (hi - lo);
}

function dropFit(drop: number, pref: DropPref): number {
  if (pref === "any") return 1;
  const [lo, hi] = pref === "low" ? [0, 5] : pref === "mid" ? [5, 9] : [9, 15];
  if (drop >= lo && drop <= hi) return 1;
  const off = drop < lo ? lo - drop : drop - hi;
  return Math.max(0, 1 - off / 4);
}

/** Score a shoe for the answers; higher is better. Also returns the reasons that drove it. */
export function score(s: Shoe, a: Answers): { score: number; reasons: Reason[] } {
  const q = s.ratings;
  const parts: [Reason, number][] = [];
  if (a.terrain === "smooth") parts.push(["road", q.road * 2], ["cushion", q.cushion]);
  if (a.terrain === "mixed") parts.push(["grip", q.grip * 1.5], ["protection", q.protection], ["road", q.road * 0.5]);
  if (a.terrain === "technical") parts.push(["grip", q.grip * 2], ["protection", q.protection * 2], ["stable", q.stability]);
  if (a.terrain === "mud") parts.push(["mud", q.mud * 3], ["grip", q.grip]);
  if (a.distance === "ultra") parts.push(["cushion", q.cushion * 1.5]);
  if (a.distance === "long") parts.push(["cushion", q.cushion * 0.75]);
  if (a.distance === "short") parts.push(["light", lightness(s.weightG) * 4]);
  if (a.feel === "cushioned") parts.push(["cushion", q.cushion * 2]);
  if (a.feel === "ground") parts.push(["ground", (6 - q.cushion) * 2]);
  if (a.feel === "balanced") parts.push(["cushion", (5 - Math.abs(q.cushion - 3.5)) * 0.5]);
  if (a.priority === "light") parts.push(["light", lightness(s.weightG) * 6]);
  if (a.priority === "stable") parts.push(["stable", q.stability * 2]);
  if (a.priority === "roomy") parts.push(["roomy", q.roomy * 2.5]);
  if (a.priority === "value") parts.push(["value", q.value * 2]);
  const base = parts.reduce((n, [, v]) => n + v, 0);
  const drop = dropFit(s.dropMm, a.drop);
  // Sum the parts by reason and keep the three that did the most work.
  const byReason = new Map<Reason, number>();
  for (const [k, v] of parts) byReason.set(k, (byReason.get(k) ?? 0) + v);
  const reasons = [...byReason.entries()].sort((x, y) => y[1] - x[1]).slice(0, 2).map(([k]) => k);
  if (a.drop !== "any" && drop === 1) reasons.push("drop");
  return { score: base * (0.6 + 0.4 * drop), reasons };
}

/** The best three, from three different brands. */
export function shortlist(a: Answers, n = 3): { shoe: Shoe; score: number; reasons: Reason[] }[] {
  const ranked = SHOES.map((shoe) => ({ shoe, ...score(shoe, a) })).sort((x, y) => y.score - x.score);
  const out: typeof ranked = [];
  for (const x of ranked) {
    if (out.some((y) => y.shoe.brand === x.shoe.brand)) continue;
    out.push(x);
    if (out.length === n) break;
  }
  return out;
}
