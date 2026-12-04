"use client";

import { Button } from "@once-ui-system/core";
import { openAskSummi } from "../AskSummi";

/** Opens the Ask Summi panel; it only works in the browser, hence its own client component. */
export function AskSummiButton({ label }: { label: string }) {
  return (
    <Button data-border="rounded" variant="secondary" onClick={openAskSummi}>
      {label}
    </Button>
  );
}
