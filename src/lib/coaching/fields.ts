// The workout editor's fields: text the coach types, read into steps and back.
// Pure, so the rules are tested without a browser.

import type { Item, Length, Range, Step, StepKind, Terrain } from "./workout";

export type FieldName = "value" | "est" | "rpe" | "pace" | "hr" | "note";
export type StepForm = {
  type: "step"; key: string; kind: StepKind; by: Length["by"]; approx: boolean; build: boolean; terrain: Terrain;
} & Record<FieldName, string>;
export type RepeatForm = { type: "repeat"; key: string; times: number; steps: StepForm[] };
export type ItemForm = StepForm | RepeatForm;

let last = 0;
/** A key for React lists and errors, unique while the page is open. */
export const newKey = () => `s${++last}`;

const two = (n: number) => String(n).padStart(2, "0");
const num = (s: string) => (/^\d+([.,]\d+)?$/.test(s) ? Number(s.replace(",", ".")) : null);

/** "40" and "1,5" are minutes; also "5:30", "1:09:00", "20 s", "5 min", "2 h". Null when it isn't a time. */
export function parseTime(text: string): number | null {
  const s = text.trim().toLowerCase();
  const clock = /^(?:(\d+):)?(\d+):([0-5]\d)$/.exec(s);
  if (clock) {
    const [h, m] = [Number(clock[1] ?? 0), Number(clock[2])];
    return clock[1] && m > 59 ? null : h * 3600 + m * 60 + Number(clock[3]);
  }
  const unit = /^([\d.,]+)\s*(s|sek|sec|''|"|min|m|'|h)?$/.exec(s);
  const n = unit && num(unit[1]);
  if (n === null) return null;
  const size = /^(s|sek|sec|''|")$/.test(unit![2] ?? "") ? 1 : unit![2] === "h" ? 3600 : 60;
  return Math.round(n * size);
}

export function timeField(s: number): string {
  if (s < 60) return `${s} s`;
  if (s % 60 === 0 && s < 3600) return String(s / 60);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return h ? `${h}:${two(m)}:${two(s % 60)}` : `${m}:${two(s % 60)}`;
}

/** Km, or metres when the coach writes "400 m". Returns metres. */
export function parseDistance(text: string): number | null {
  const m = /^([\d.,]+)\s*(km|m)?$/.exec(text.trim().toLowerCase());
  const n = m && num(m[1]);
  return n === null ? null : Math.round(m![2] === "m" ? n : n * 1000);
}

export const distanceField = (m: number, decimal: string) => (m < 1000 ? `${m} m` : String(m / 1000).replace(".", decimal));

/** "6" or "5–7". undefined when empty, null when wrong or outside the limits. */
function parseRange(text: string, one: (s: string) => number | null, lo: number, hi: number): Range | undefined | null {
  if (!text.trim()) return undefined;
  const parts = text.split(/[-–—→]/).map((s) => one(s.trim()));
  if (parts.length > 2 || parts.some((n) => n === null || n < lo || n > hi)) return null;
  const [a, b = a] = parts as number[];
  return { min: Math.min(a, b), max: Math.max(a, b) };
}

const rangeField = (r: Range | undefined, say: (n: number) => string) =>
  r ? (r.min === r.max ? say(r.min) : `${say(r.min)}–${say(r.max)}`) : "";
const clock = (n: number) => `${Math.floor(n / 60)}:${two(n % 60)}`;

export const emptyStep = (kind: StepKind = "run"): StepForm => ({
  type: "step", key: newKey(), kind, by: "time", approx: false, build: false, terrain: "any",
  value: "10", est: "", rpe: "", pace: "", hr: "", note: "",
});

function stepForm(s: Step, decimal: string): StepForm {
  const l = s.length;
  return {
    type: "step", key: newKey(), kind: s.kind, by: l.by, terrain: s.terrain, build: !!s.build,
    approx: l.by === "time" && !!l.approx,
    value: l.by === "distance" ? distanceField(l.meters, decimal) : l.by === "climb" ? String(l.meters) : timeField(l.seconds),
    est: "estSeconds" in l && l.estSeconds !== undefined ? timeField(l.estSeconds) : "",
    rpe: rangeField(s.rpe, (n) => String(n).replace(".", decimal)),
    pace: rangeField(s.pace, clock),
    hr: rangeField(s.hr, String),
    note: s.note ?? "",
  };
}

export const toForm = (items: Item[], decimal: string): ItemForm[] =>
  items.map((i) =>
    i.type === "repeat" ? { type: "repeat", key: newKey(), times: i.times, steps: i.steps.map((s) => stepForm(s, decimal)) } : stepForm(i, decimal),
  );

const within = (n: number | null, lo: number, hi: number) => (n !== null && n >= lo && n <= hi ? n : null);
const half = (s: string) => { const n = num(s); return n === null ? null : Math.round(n * 2) / 2; };

function readStep(f: StepForm): { step: Step; wrong: FieldName[] } {
  const wrong: FieldName[] = [];
  const check = <T>(name: FieldName, value: T | null): T | undefined => {
    if (value === null) wrong.push(name);
    return value ?? undefined;
  };
  const amount =
    f.by === "distance" ? within(parseDistance(f.value), 10, 200_000)
    : f.by === "climb" ? within(num(f.value.trim()), 5, 10_000)
    : within(parseTime(f.value), 5, 86_400);
  const value = check("value", amount) ?? 0;
  const byRoad = f.by === "distance" || f.by === "climb";
  const est = byRoad && f.est.trim() ? check("est", within(parseTime(f.est), 5, 86_400)) : undefined;
  const rpe = check("rpe", parseRange(f.rpe, half, 1, 10));
  const pace = check("pace", parseRange(f.pace, parseTime, 120, 1800));
  const hr = check("hr", parseRange(f.hr, num, 40, 230));
  const note = check("note", f.note.trim().length <= 200 ? f.note.trim() : null);
  const length: Length =
    f.by === "time" ? { by: "time", seconds: value, ...(f.approx && { approx: true }) }
    : f.by === "lap" ? { by: "lap", seconds: value }
    : { by: f.by, meters: Math.round(value), ...(est !== undefined && { estSeconds: est }) };
  const step: Step = {
    type: "step", kind: f.kind, length,
    ...(rpe && { rpe }), ...(rpe && f.build && rpe.min < rpe.max && { build: true }),
    ...(pace && { pace }), ...(hr && { hr }), terrain: f.terrain, ...(note && { note }),
  };
  return { step, wrong };
}

/** Reads the whole form. `errors` lists the wrong fields by step key; `items` is null while there are any. */
export function readForm(form: ItemForm[]): { items: Item[] | null; errors: Record<string, FieldName[]> } {
  const errors: Record<string, FieldName[]> = {};
  const read = (f: StepForm) => {
    const { step, wrong } = readStep(f);
    if (wrong.length) errors[f.key] = wrong;
    return step;
  };
  const items = form.map((f): Item => (f.type === "repeat" ? { type: "repeat", times: f.times, steps: f.steps.map(read) } : read(f)));
  return { items: Object.keys(errors).length ? null : items, errors };
}

export type ListEdit = "up" | "down" | "duplicate" | "remove";

const copy = <T extends ItemForm>(f: T): T =>
  f.type === "repeat" ? { ...f, key: newKey(), steps: f.steps.map(copy) } : { ...f, key: newKey() };

function editOne<T extends ItemForm>(list: T[], at: number, edit: ListEdit): T[] {
  const next = [...list];
  if (edit === "remove") next.splice(at, 1);
  else if (edit === "duplicate") next.splice(at + 1, 0, copy(list[at]));
  else {
    const to = at + (edit === "up" ? -1 : 1);
    if (to < 0 || to >= list.length) return list;
    [next[at], next[to]] = [next[to], next[at]];
  }
  return next;
}

/** Moves, copies or removes a step or a repeat. A step inside a repeat stays inside it; an emptied repeat goes away. */
export function editList(form: ItemForm[], key: string, edit: ListEdit): ItemForm[] {
  const at = form.findIndex((i) => i.key === key);
  if (at >= 0) return editOne(form, at, edit);
  return form
    .map((i) => {
      const k = i.type === "repeat" ? i.steps.findIndex((s) => s.key === key) : -1;
      return i.type === "repeat" && k >= 0 ? { ...i, steps: editOne(i.steps, k, edit) } : i;
    })
    .filter((i) => i.type === "step" || i.steps.length > 0);
}
