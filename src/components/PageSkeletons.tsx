"use client";

import { Column, Grid, Row, Skeleton } from "@once-ui-system/core";
import { Suspense, type ReactNode } from "react";
import { useI18n } from "../i18n/I18nProvider";
import { TopBar } from "./TopBar";

/**
 * Loading placeholders that keep each page's real frame (header, column widths,
 * side nav), so nothing jumps when the content streams in.
 */

/**
 * The header reads the address, which Next.js can't know while it pre-renders
 * a skeleton; an empty bar of the same height holds its place until it can.
 */
function Header() {
  return (
    <Suspense fallback={<Row fillWidth height="56" minHeight="56" background="page" />}>
      <Header />
    </Suspense>
  );
}

/** Home and any page without its own skeleton: hero text, two buttons, the map block. */
export function HomeSkeleton() {
  const { t } = useI18n();
  return (
    <>
      <Header />
      <Column fillWidth horizontal="center" paddingX="24" paddingTop="32" paddingBottom="80" s={{ paddingTop: "24" }}>
        <Column maxWidth="l" fillWidth gap="24" aria-busy="true" aria-label={t.states.loadingPage}>
          <Skeleton shape="block" width="16rem" height="32" radius="full" />
          <Column gap="12" paddingTop="8">
            <Skeleton shape="line" size="xl" width="32rem" maxWidth="100%" />
            <Skeleton shape="line" width="28rem" maxWidth="100%" delay={1} />
          </Column>
          <Row gap="12">
            <Skeleton shape="block" width="10rem" height="40" delay={2} />
            <Skeleton shape="block" width="8rem" height="40" delay={2} />
          </Row>
          <Skeleton shape="block" height="28rem" delay={3} />
        </Column>
      </Column>
    </>
  );
}

/** The side-nav frame the tool and race pages share: nav rows on the left, a 704px column. */
function SideNavFrame({ rows, children }: { rows: number; children: ReactNode }) {
  const { t } = useI18n();
  return (
    <>
      <Header />
      <Column fillWidth horizontal="center" paddingX="24" paddingTop="32" paddingBottom="80" s={{ paddingX: "16" }}>
        <Row fillWidth horizontal="center" gap="48" aria-busy="true" aria-label={t.states.loadingPage}>
          <Column style={{ width: "14rem", flexShrink: 0 }} gap="12" paddingTop="12" paddingX="12" m={{ hide: true }}>
            <Skeleton shape="line" size="s" width="6rem" />
            {Array.from({ length: rows }, (_, i) => (
              <Skeleton key={i} shape="line" width={`${8 + ((i * 3) % 4)}rem`} delay={1} />
            ))}
          </Column>
          <Column maxWidth="44rem" fillWidth gap="32">
            {children}
          </Column>
        </Row>
      </Column>
    </>
  );
}

function Intro({ crumbs = true }: { crumbs?: boolean }) {
  return (
    <Column gap="12">
      {crumbs && <Skeleton shape="line" size="s" width="12rem" />}
      <Skeleton shape="line" size="xl" width="24rem" maxWidth="100%" delay={1} />
      <Skeleton shape="line" width="32rem" maxWidth="100%" delay={2} />
    </Column>
  );
}

/** A tool page: hero photo, title, lead, the tool box. */
export function ToolPageSkeleton() {
  return (
    <SideNavFrame rows={6}>
      <Skeleton shape="block" style={{ aspectRatio: "2 / 1", height: "auto" }} />
      <Intro />
      <Skeleton shape="block" height="24rem" delay={3} />
    </SideNavFrame>
  );
}

/** A race page: title, date line, the four stat tiles, actions, distances. */
export function RacePageSkeleton() {
  return (
    <SideNavFrame rows={7}>
      <Intro />
      <Grid columns="4" gap="12" m={{ columns: "2" }}>
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} shape="block" height="6rem" delay={2} />
        ))}
      </Grid>
      <Skeleton shape="block" height="64" delay={3} />
      <Column gap="12">
        <Skeleton shape="line" size="l" width="10rem" delay={3} />
        <Skeleton shape="block" height="16rem" delay={4} />
      </Column>
    </SideNavFrame>
  );
}
