"use client";

import { Tag } from "@once-ui-system/core";
import type { ComponentProps } from "react";

/** A Tag with a fill you can see in dark too, where Once UI's neutral one blends into the panel. */
export function Pill({ style, ...rest }: ComponentProps<typeof Tag>) {
  return <Tag {...rest} style={{ background: "var(--neutral-alpha-weak)", ...style }} />;
}
