"use client";

import { useState } from "react";
import { Button, Row } from "@once-ui-system/core";

/**
 * A submit button that asks once before it submits: the first press swaps it
 * for a confirm and a cancel button. For actions that are hard to undo.
 */
export function ConfirmSubmit({ label, confirmLabel, cancelLabel }: { label: string; confirmLabel: string; cancelLabel: string }) {
  const [asking, setAsking] = useState(false);
  if (!asking) {
    return <Button type="button" size="s" variant="secondary" onClick={() => setAsking(true)}>{label}</Button>;
  }
  return (
    <Row gap="8" wrap>
      <Button type="submit" size="s" variant="primary" autoFocus>{confirmLabel}</Button>
      <Button type="button" size="s" variant="tertiary" onClick={() => setAsking(false)}>{cancelLabel}</Button>
    </Row>
  );
}
