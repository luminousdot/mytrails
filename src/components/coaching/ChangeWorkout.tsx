"use client";

import { Column, IconButton, Input, Row } from "@once-ui-system/core";
import { useState } from "react";
import type { SavedWorkout } from "../../lib/coaching/library";
import { MAX_TEXT } from "../../lib/coaching/limits";
import type { Typed } from "./api";
import { Live } from "./Live";
import { Note } from "./Note";
import { useTyping } from "./useTyping";
import { useWords } from "./useWords";

/** Change the open workout in words: "4 repeats and a longer cool-down". */
export function ChangeWorkout({ workout, onSaved, onNewer, onBusy }: {
  workout: SavedWorkout;
  onSaved: (result: Typed) => void;
  onNewer: (current: SavedWorkout) => void;
  onBusy: (busy: boolean) => void;
}) {
  const { c } = useWords();
  const [text, setText] = useState("");
  const { busy, problem, send } = useTyping({ workout, onSaved: (r) => { setText(""); onSaved(r); }, onNewer });
  const submit = async () => { onBusy(true); await send(text); onBusy(false); };
  return (
    <Column as="form" fillWidth gap="12" onSubmit={(e) => { e.preventDefault(); submit(); }}>
      <Row fillWidth gap="8" vertical="center">
        <Input id="change-workout" size="s" label={c.change.label} placeholder={c.change.placeholder} maxLength={MAX_TEXT} value={text} onValueChange={setText} readOnly={busy} />
        <IconButton type="submit" icon="arrowUp" size="l" aria-label={c.change.send} loading={busy} disabled={busy || !text.trim()} />
      </Row>
      <Live>
        {problem?.kind === "unclear" && <Note icon="help">{problem.question}</Note>}
        {problem?.kind === "failed" && <Note icon="refresh">{c.change.failed}</Note>}
        {problem?.kind === "unknown" && <Note icon="refresh">{c.change.unknown}</Note>}
        {problem?.kind === "limit" && <Note icon="info">{c.typing.limit}</Note>}
        {problem?.kind === "signedOut" && <Note icon="info">{c.typing.signedOut}</Note>}
      </Live>
    </Column>
  );
}
