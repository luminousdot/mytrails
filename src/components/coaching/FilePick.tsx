"use client";

import { Button, Column, Feedback } from "@once-ui-system/core";
import { useRef, useState, type ComponentProps } from "react";
import { MAX_FILE, readRunFile, type RunFile } from "../../lib/coaching/runFile";
import { useWords } from "./useWords";

/**
 * Picks a watch's file and reads it here, in the browser. `onRun` may answer with what went
 * wrong afterwards. No `accept`: phones grey out endings they don't know, .fit among them.
 */
export function FilePick({ onRun, children, ...button }: { onRun: (run: RunFile) => Promise<string | void> | void } & ComponentProps<typeof Button>) {
  const { c } = useWords();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function read(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    setError("");
    try {
      const got = file.size > MAX_FILE ? { problem: "big" as const } : await readRunFile(new Uint8Array(await file.arrayBuffer()));
      setError("problem" in got ? c.report.fileProblem[got.problem] : ((await onRun(got.run)) ?? ""));
    } catch {
      setError(c.report.fileProblem.damaged);
    }
    setBusy(false);
  }

  return (
    <Column>
      <input ref={input} type="file" hidden aria-hidden tabIndex={-1} onChange={(e) => { const [file] = e.target.files ?? []; e.target.value = ""; read(file); }} />
      <Button {...button} prefixIcon="watch" loading={busy} disabled={busy} onClick={() => input.current?.click()}>{busy ? c.report.reading : children}</Button>
      <div aria-live="polite">{error && <Column paddingTop="12"><Feedback tone="danger" description={error} /></Column>}</div>
    </Column>
  );
}
