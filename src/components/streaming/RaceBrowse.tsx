"use client";

import { Button, Column, Grid, Heading, Row, Scroller, SegmentedControl, Text } from "@once-ui-system/core";
import { useMemo, useState } from "react";
import { localePath } from "../../i18n";
import { useI18n } from "../../i18n/I18nProvider";
import { bucketKeys, formatDates, raceBucket } from "../../lib/race-utils";
import { useSavedRaces } from "../../lib/saved-races";
import type { DistanceBucket, Race } from "../../lib/types";
import { RaceThumb } from "../RaceThumb";
import { StartsIn } from "../StartsIn";
import { RaceRowCard, RaceTile } from "./RaceTile";

const PAGE = 12;

/**
 * Streaming 3, as races: "Continue listening" becomes the visitor's saved
 * races, "Browse shows" a grid of compact race cards with a distance filter,
 * and the sticky player a bar for the next saved race.
 */
export function RaceBrowse({ races }: { races: Race[] }) {
  const { lang, t } = useI18n();
  const s = t.streamLab;
  const { ids } = useSavedRaces();
  const [bucket, setBucket] = useState<"all" | DistanceBucket>("all");
  const [shown, setShown] = useState(PAGE);

  const saved = useMemo(() => races.filter((r) => ids.includes(r.id)), [races, ids]);
  const filtered = useMemo(
    () => (bucket === "all" ? races : races.filter((r) => raceBucket(r) === bucket)),
    [races, bucket],
  );
  // Only offer the distances that have races.
  const present = bucketKeys.filter((b) => races.some((r) => raceBucket(r) === b));
  const nextSaved = saved[0];

  return (
    <>
      {saved.length > 0 && (
        <Column as="section" fillWidth gap="16" aria-label={s.savedTitle}>
          <Row fillWidth horizontal="between" vertical="center" gap="12" wrap>
            <Heading as="h2" textVariant="heading-strong-xl">
              {s.savedTitle}
            </Heading>
            <Button href={localePath(lang, "/my-races")} size="s" variant="tertiary" suffixIcon="arrowRight">
              {t.nav.savedRaces}
            </Button>
          </Row>
          <Scroller fillWidth fadeColor="page">
            <Row fitWidth gap="20" paddingY="16">
              {saved.map((race) => (
                <RaceTile key={race.id} race={race} width="16rem" />
              ))}
            </Row>
          </Scroller>
        </Column>
      )}

      <Column as="section" fillWidth gap="20" aria-label={s.browseTitle}>
        <Row fillWidth horizontal="between" vertical="center" gap="12" wrap>
          <Column gap="4">
            <Heading as="h2" textVariant="heading-strong-xl">
              {s.browseTitle}
            </Heading>
            {saved.length === 0 && (
              <Text textVariant="body-default-s" onBackground="neutral-weak">
                {s.savedLead}
              </Text>
            )}
          </Column>
          <SegmentedControl
            aria-label={s.browseTitle}
            fillWidth={false}
            buttons={[
              { value: "all", label: s.all },
              ...present.map((b) => ({ value: b, label: t.buckets[b].label })),
            ]}
            value={bucket}
            onValueChange={(v) => {
              setBucket(v as "all" | DistanceBucket);
              setShown(PAGE);
            }}
          />
        </Row>
        <Grid fillWidth columns="3" gap="12" m={{ columns: "2" }} s={{ columns: "1" }}>
          {filtered.slice(0, shown).map((race) => (
            <RaceRowCard key={race.id} race={race} />
          ))}
        </Grid>
        {filtered.length > shown && (
          <Row fillWidth horizontal="center">
            <Button variant="secondary" onClick={() => setShown((n) => n + PAGE)} prefixIcon="plus">
              {s.showMore}
            </Button>
          </Row>
        )}
      </Column>

      {/* The sticky "now playing" bar: your next saved race. */}
      {nextSaved && (
        <Row
          fillWidth
          position="sticky"
          bottom="0"
          zIndex={2}
          paddingY="12"
          paddingX="24"
          background="surface"
          horizontal="center"
          radius="l"
          style={{ backdropFilter: "blur(1rem)" }}
        >
          <Row maxWidth="l" gap="16" vertical="center">
            <RaceThumb race={nextSaved} />
            <Column flex={1} minWidth="0" gap="2">
              <Text textVariant="label-strong-m" onBackground="neutral-strong" style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {nextSaved.name}
              </Text>
              <Text textVariant="label-default-s" onBackground="neutral-weak" suppressHydrationWarning>
                {formatDates(nextSaved, lang, true)}
              </Text>
            </Column>
            <StartsIn date={nextSaved.date_start} size="s" />
            <Row s={{ hide: true }}>
              <Button size="s" href={localePath(lang, `/races/${nextSaved.slug}`)}>
                {s.details}
              </Button>
            </Row>
          </Row>
        </Row>
      )}
    </>
  );
}
