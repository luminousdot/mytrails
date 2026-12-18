// Runs the typed workouts in tests/coaching-typing-cases.json through the real
// model and reports what it got wrong, how long it took and what it cost.
// SPENDS MONEY: one request per case.
//
//   npm run coaching:typing-check
//   npm run coaching:typing-check -- --model claude-sonnet-5-5
import { readFileSync } from "node:fs";
import Anthropic from "@anthropic-ai/sdk";
import { draftWorkout, TYPING_MODEL } from "../src/lib/coaching/typing.ts";
import { clock, fromDraft, totals } from "../src/lib/coaching/workout.ts";

/** Dollars per million tokens, in and out (list prices, November 2026). */
const PRICE = { "claude-opus-5-5": [4, 20], "claude-sonnet-5-5": [2, 10], "claude-haiku-5-5": [0.1, 0.5] };
const at = process.argv.indexOf("--model");
const model = at > 0 ? process.argv[at + 1] : TYPING_MODEL;
const cases = JSON.parse(readFileSync(new URL("../tests/coaching-typing-cases.json", import.meta.url), "utf8"));
const client = new Anthropic();
const log = console.log;
console.log = () => {}; // draftWorkout's own log lines

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
function differences(expect, draft) {
  const { workout, warnings } = fromDraft(draft);
  const out = [];
  if (draft.status !== (expect.status ?? "workout")) out.push(`status ${draft.status}`);
  if (expect.status === "unclear" || !workout) return workout || expect.status === "unclear" ? out : [...out, "no workout"];
  const sum = totals(workout.items);
  const steps = workout.items.flatMap((i) => (i.type === "repeat" ? i.steps : [i]));
  for (const key of ["seconds", "approx", "climb"])
    if (key in expect && sum[key] !== expect[key]) out.push(`${key} ${sum[key]}, expected ${expect[key]}`);
  const repeats = workout.items.filter((i) => i.type === "repeat").map((i) => i.times);
  if (expect.repeats && !same(repeats, expect.repeats)) out.push(`repeats ${repeats}`);
  for (const key of ["rpe", "pace"])
    for (const [min, max] of expect[key] ?? [])
      if (!steps.some((s) => s[key]?.min === min && s[key]?.max === max)) out.push(`no ${key} ${min}-${max}`);
  if (expect.noPace && steps.some((s) => s.pace)) out.push("invented a pace");
  if (expect.builds && steps.filter((s) => s.build).length !== expect.builds) out.push("no progression step");
  if (expect.warns && !warnings.length) out.push("no warning that the total does not fit");
  return out;
}

const times = [];
const tokens = { input: 0, output: 0 };
let passed = 0;
for (const { text, lang, expect } of cases) {
  const started = Date.now();
  const result = await draftWorkout(client, { text, lang }, model);
  times.push(Date.now() - started);
  const wrong = result.ok ? differences(expect, result.draft) : ["the call failed"];
  if (!wrong.length) passed++;
  log(`${wrong.length ? "✖" : "✔"} ${text}`);
  for (const w of wrong) log(`    ${w}`);
  if (!result.ok) continue;
  tokens.input += result.usage.input;
  tokens.output += result.usage.output;
  const { workout } = fromDraft(result.draft);
  if (workout) log(`    ${workout.name} · ${clock(totals(workout.items).seconds)}`);
  else log(`    asks: ${result.draft.question}`);
  for (const a of result.draft.assumptions) log(`    – ${a}`);
}
times.sort((a, b) => a - b);
const price = PRICE[model];
const cost = price && (tokens.input * price[0] + tokens.output * price[1]) / 1e6;
log(`\n${model}: ${passed}/${cases.length} right`);
log(`Time: median ${times[times.length >> 1]} ms, slowest ${times.at(-1)} ms`);
log(`Tokens: ${tokens.input} in, ${tokens.output} out${price ? ` · $${cost.toFixed(3)}, $${(cost / cases.length).toFixed(4)} each` : ""}`);
