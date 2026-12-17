// The call that turns typed text into a workout draft (src/lib/coaching/typing.ts),
// with the real Claude client and canned answers instead of the network. Run: npm test
import test from "node:test";
import assert from "node:assert/strict";
import Anthropic from "@anthropic-ai/sdk";
import { draftWorkout } from "../src/lib/coaching/typing.ts";

const step = {
  kind: "run", by: "time", value: 1800, est_seconds: null, approx: false, flexible: false, share: null,
  rpe_min: 4, rpe_max: 4, build: false, pace_min: null, pace_max: null, hr_min: null, hr_max: null,
  terrain: "any", note: "", group: 0, times: 1,
};
const draft = { status: "workout", question: "", name: "Lagano", notes: "", tags: ["lagano"], total_seconds: null, steps: [step], assumptions: [] };

/** A client whose every request gets `answer`; `sent` collects the request bodies. */
function client(answer, sent = []) {
  return new Anthropic({
    apiKey: "test",
    fetch: async (_url, init) => {
      sent.push(JSON.parse(init.body));
      if (typeof answer === "number") return Response.json({ type: "error", error: { type: "api_error", message: "no" } }, { status: answer });
      return Response.json({
        id: "msg_1", type: "message", role: "assistant", model: "claude-opus-5-5", stop_sequence: null,
        stop_reason: answer.stop ?? "end_turn",
        content: answer.stop === "refusal" ? [] : [{ type: "text", text: answer.text ?? JSON.stringify(answer.draft) }],
        usage: { input_tokens: 10, output_tokens: 20 },
      });
    },
  });
}

/** Runs `fn` and returns everything it wrote to the console. */
async function logged(fn) {
  const { log, error } = console;
  const lines = [];
  console.log = console.error = (...a) => lines.push(a.join(" "));
  try { return { result: await fn(), lines: lines.join("\n") }; } finally { Object.assign(console, { log, error }); }
}

test("a good answer becomes a draft, and the typed text stays out of the logs", async () => {
  const sent = [];
  const { result, lines } = await logged(() => draftWorkout(client({ draft }, sent), { text: "30 min lagano", lang: "sr" }));
  assert.deepEqual(result, { ok: true, draft, usage: { input: 10, output: 20 } });
  assert.match(sent[0].messages[0].content, /<typed>\n30 min lagano\n<\/typed>/);
  assert.doesNotMatch(sent[0].messages[0].content, /<current>/);
  assert.match(lines, /10 in, 20 out/);
  assert.doesNotMatch(lines, /lagano/i);
});

test("changing a workout sends only the workout itself", async () => {
  const sent = [];
  const current = { id: "secret-id", version: 3, createdAt: "x", lastUsedAt: null, name: "A", notes: "", tags: [], items: [] };
  await logged(() => draftWorkout(client({ draft }, sent), { text: "duže", lang: "sr", current }));
  assert.match(sent[0].messages[0].content, /<current>\n\{"name":"A","notes":"","tags":\[\],"items":\[\]\}\n<\/current>/);
  assert.doesNotMatch(JSON.stringify(sent[0]), /secret-id/);
});

test("a refusal, a cut-off answer, broken JSON or an error all fail the same quiet way", async () => {
  for (const answer of [{ stop: "refusal" }, { draft, stop: "max_tokens" }, { text: "{oops" }, 400]) {
    const { result } = await logged(() => draftWorkout(client(answer), { text: "x", lang: "en" }));
    assert.deepEqual(result, { ok: false }, JSON.stringify(answer));
  }
});

test("words that run long are cut instead of losing the workout", async () => {
  const long = { ...draft, name: "a".repeat(200), notes: "b".repeat(2000), tags: Array(12).fill("c".repeat(60)), steps: [{ ...step, note: "d".repeat(400) }] };
  const { result } = await logged(() => draftWorkout(client({ draft: long }), { text: "x", lang: "en" }));
  assert.deepEqual([result.draft.name.length, result.draft.notes.length, result.draft.tags.length, result.draft.tags[0].length, result.draft.steps[0].note.length], [80, 1000, 8, 24, 200]);
});

test("a missing name or an effort of 0 doesn't lose the workout", async () => {
  const odd = { ...draft, name: " ", steps: [{ ...step, kind: "rest", rpe_min: 0, rpe_max: 0 }] };
  const { result } = await logged(() => draftWorkout(client({ draft: odd }), { text: "30 min pauza", lang: "sr" }));
  assert.equal(result.draft.name, "30 min pauza");
  assert.deepEqual([result.draft.steps[0].rpe_min, result.draft.steps[0].rpe_max], [null, null]);
});
