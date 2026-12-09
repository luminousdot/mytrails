"use client";

import { Column, Logo, Media } from "@once-ui-system/core";
import { fill } from "../i18n";
import { useI18n } from "../i18n/I18nProvider";
import type { Race } from "../lib/types";
import { MapCover } from "./MapCover";

/**
 * The race's cover in its details panel: the official race logo when the
 * organiser gave one, otherwise our map of the course with the mytrail.run
 * mark on it as a placeholder. Fills the width at a fixed aspect ratio.
 */
export function RaceLogoCover({ race }: { race: Race }) {
  const { t } = useI18n();
  if (race.logo_url) {
    return (
      <Column fillWidth radius="m" overflow="hidden" background="neutral-alpha-weak" padding="16" style={{ aspectRatio: "16 / 9" }}>
        <Media src={race.logo_url} alt={fill(t.raceHeader.logoAlt, { name: race.name })} unoptimized objectFit="contain" fill />
      </Column>
    );
  }
  return (
    <Column fillWidth radius="m" overflow="hidden" position="relative" style={{ aspectRatio: "16 / 9" }}>
      <MapCover race={race} wide />
      {/* Our mark in a corner, so the course in the middle stays visible. */}
      <Column position="absolute" top="8" left="8" background="surface" radius="full" padding="8" shadow="m">
        <Logo size="s" icon={{ light: "/brand/mark-compact-light.svg", dark: "/brand/mark-compact-dark.svg" }} aria-hidden />
      </Column>
    </Column>
  );
}
