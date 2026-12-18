"use client";

import { fill } from "../../i18n";
import { useI18n } from "../../i18n/I18nProvider";
import { lineText } from "../../lib/coaching/describe";
import { clock, totals, type Item } from "../../lib/coaching/workout";

/** The coaching words, and the ways a workout is summed up on every screen. */
export function useWords() {
  const { lang, t } = useI18n();
  const c = t.coaching;
  return {
    lang,
    t,
    c,
    words: c.words,
    line: (items: Item[]) => lineText(items, c.words),
    /** "~1:09:00", or "at least ~59:00" when some steps have no time. */
    total: (items: Item[]) => {
      const sum = totals(items);
      const time = `${sum.approx ? "~" : ""}${clock(sum.seconds)}`;
      return sum.unknown ? fill(c.atLeast, { time }) : time;
    },
    climb: (items: Item[]) => {
      const { climb } = totals(items);
      return climb ? fill(c.words.climb, { n: climb }) : "";
    },
  };
}
