"use client";

import { Input } from "@once-ui-system/core";
import { useId, useState } from "react";
import { useI18n } from "../../i18n/I18nProvider";

const HEX = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i;

/** "eda321", "#EDA321" or "#fa3" → "#EDA321" / "#FFAA33"; null if it isn't a hex colour. */
export function normalizeHex(input: string): string | null {
  const m = input.trim().match(HEX);
  if (!m) return null;
  const h = m[1].length === 3 ? [...m[1]].map((c) => c + c).join("") : m[1];
  return `#${h.toUpperCase()}`;
}

/**
 * A text field for a hex colour, so a code can be pasted or typed. It reports
 * only valid colours; while the text isn't one yet, it says so and keeps the
 * last good colour.
 */
export function HexField({
  label,
  value,
  onChange,
}: {
  label: string;
  /** The current colour, or "" when it isn't a hex colour (a theme token, say). */
  value: string;
  onChange: (hex: string) => void;
}) {
  const { t } = useI18n();
  const id = useId();
  const [draft, setDraft] = useState(value);
  const [seen, setSeen] = useState(value);
  // A new value from outside (a swatch, a preset, Reset) replaces the draft.
  if (value !== seen) {
    setSeen(value);
    setDraft(value);
  }
  const good = normalizeHex(draft);
  const invalid = draft.trim() !== "" && !good;
  return (
    <Input
      id={id}
      label={label}
      size="s"
      value={draft}
      placeholder="#EDA321"
      spellCheck={false}
      autoComplete="off"
      error={invalid}
      errorMessage={invalid ? t.themeLab.hexInvalid : undefined}
      prefix={
        <span
          aria-hidden
          style={{
            width: 16,
            height: 16,
            borderRadius: 4,
            flexShrink: 0,
            background: normalizeHex(draft) ?? (value || "transparent"),
            boxShadow: "inset 0 0 0 1px var(--neutral-alpha-medium)",
          }}
        />
      }
      onValueChange={(next) => {
        setDraft(next);
        const hex = normalizeHex(next);
        if (hex) {
          setSeen(hex);
          onChange(hex);
        }
      }}
    />
  );
}
