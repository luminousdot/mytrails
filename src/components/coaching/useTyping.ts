"use client";

import { useRef, useState } from "react";
import { useI18n } from "../../i18n/I18nProvider";
import type { SavedWorkout } from "../../lib/coaching/library";
import { typeWorkout, type Typed } from "./api";

export type Typing = ReturnType<typeof useTyping>;
export type TypingProblem = { kind: "unclear"; question: string } | { kind: "failed" | "unknown" | "limit" | "signedOut" };

/**
 * Sends typed text, for a new workout or a change to `workout`. One request id
 * is kept per text, so trying the same text again can't save it twice, and a
 * second tap while one is running does nothing. Keep it in a component that
 * stays on the page for as long as the text does.
 */
export function useTyping({ workout, onSaved, onNewer }: {
  workout?: SavedWorkout;
  onSaved: (result: Typed, text: string) => void;
  onNewer?: (current: SavedWorkout) => void;
}) {
  const { lang } = useI18n();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<TypingProblem | null>(null);
  const running = useRef(false);
  const request = useRef({ text: "", id: "" });

  async function send(raw: string) {
    const text = raw.trim();
    if (!text || running.current) return;
    running.current = true;
    setBusy(true);
    setProblem(null);
    if (request.current.text !== text) request.current = { text, id: crypto.randomUUID() };
    const { status, data } = await typeWorkout({ text, lang, requestId: request.current.id, ...(workout && { id: workout.id, version: workout.version }) });
    running.current = false;
    setBusy(false);
    if (status === 200 && data.kind === "saved") {
      request.current = { text: "", id: "" };
      onSaved(data as Typed, raw);
    } else if (status === 200 && data.kind === "unclear") setProblem({ kind: "unclear", question: data.question ?? "" });
    else if (status === 409 && data.workout) onNewer?.(data.workout);
    else if (status === 0) setProblem({ kind: "unknown" });
    else if (status === 429) setProblem({ kind: "limit" });
    else if (status === 401 || status === 403) setProblem({ kind: "signedOut" });
    else setProblem({ kind: "failed" });
  }

  return { busy, problem, send };
}
