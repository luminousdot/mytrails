"use client";

import { Column, Input, Row, SegmentedControl, Text, Textarea, ToggleButton } from "@once-ui-system/core";
import { useI18n } from "../../i18n/I18nProvider";
import { HOURS, type Profile } from "../../lib/coaching/person";

/** What a runner tells their coach about themselves: name, hours, days and injuries. */
export function ProfileFields({ value, onChange, errors = {} }: {
  value: Profile;
  onChange: (p: Profile) => void;
  errors?: { name?: string };
}) {
  const { t } = useI18n();
  const p = t.coaching.profile;
  const set = (change: Partial<Profile>) => onChange({ ...value, ...change });
  const toggle = (day: number) =>
    set({ days: value.days.includes(day) ? value.days.filter((d) => d !== day) : [...value.days, day].sort((a, b) => a - b) });
  return (
    <Column fillWidth gap="24">
      <Input id="profile-name" label={p.name} value={value.name} autoComplete="name" maxLength={80}
        onChange={(e) => set({ name: e.target.value })} error={!!errors.name} errorMessage={errors.name} />
      <Column fillWidth gap="12">
        <Text as="span" id="profile-hours" textVariant="label-strong-m">{p.hours}</Text>
        <SegmentedControl fillWidth scroll={false} semantics="radio" aria-labelledby="profile-hours" value={value.hours ?? ""}
          onValueChange={(h) => set({ hours: h as Profile["hours"] })}
          buttons={HOURS.map((h) => ({ value: h, label: p.hoursOptions[h] }))} />
      </Column>
      <Column fillWidth gap="12">
        <Text as="span" id="profile-days" textVariant="label-strong-m">{p.days}</Text>
        <Row fillWidth gap="4" role="group" aria-labelledby="profile-days">
          {p.dayNames.map((name, day) => (
            <Row key={name} flex={1}>
              <ToggleButton fillWidth variant="subtle" selected={value.days.includes(day)} aria-pressed={value.days.includes(day)}
                onClick={() => toggle(day)}>{name}</ToggleButton>
            </Row>
          ))}
        </Row>
      </Column>
      <Textarea id="profile-injuries" label={p.injuries} description={p.injuriesNote} lines={2} maxLength={1000}
        value={value.injuries} onChange={(e) => set({ injuries: e.target.value })} />
    </Column>
  );
}
