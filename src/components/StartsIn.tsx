"use client";

import { Text } from "@once-ui-system/core";
import { useI18n } from "../i18n/I18nProvider";
import { startsIn } from "../i18n/words";
import { daysUntil } from "../lib/race-utils";

// "Today" depends on the visitor's clock, so it is worked out in the browser,
// not baked into the prerendered page.
export function StartsIn({ date, size = "l" }: { date: string; /** "s" sits in a row of tags. */ size?: "l" | "s" }) {
  const { lang } = useI18n();
  return (
    <Text textVariant={size === "s" ? "label-strong-m" : "heading-strong-l"} onBackground={size === "s" ? "brand-medium" : undefined} suppressHydrationWarning>
      {startsIn(lang, daysUntil(date))}
    </Text>
  );
}
