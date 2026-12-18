"use client";

import { Column } from "@once-ui-system/core";

/** Messages that appear are read out. Always on the page, but takes no room while it's empty. */
export function Live({ children }: { children: React.ReactNode }) {
  const empty = !children || (Array.isArray(children) && children.every((c) => !c));
  return <Column fillWidth gap="12" role="status" position={empty ? "absolute" : "relative"}>{children}</Column>;
}
