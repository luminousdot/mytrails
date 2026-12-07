"use client";

import { Column, Row, Skeleton } from "@once-ui-system/core";

/**
 * Layout-preserving placeholder for the RaceExplorer while it streams in.
 * Matches the explorer's filter bar + list structure so the page doesn't
 * shift when the real content arrives.
 */
export function RaceExplorerSkeleton() {
  return (
    <Column maxWidth="l" gap="32" fillWidth aria-busy="true">
      {/* Filter bar */}
      <Column gap="16">
        <Row gap="12" wrap>
          <Skeleton shape="block" height={48} style={{ flex: "1 1 16rem" }} />
          <Skeleton shape="block" height={48} style={{ flex: "0 0 14rem" }} />
          <Skeleton shape="block" height={48} style={{ flex: "0 0 12rem" }} />
        </Row>
        <Row gap="12" vertical="center" horizontal="between">
          <Row gap="8" flex={1}>
            {[80, 72, 88, 64, 72].map((w, i) => (
              <Skeleton key={i} shape="block" height={36} width={w} delay={i * 60} />
            ))}
          </Row>
          <Skeleton shape="block" height={36} width={240} />
        </Row>
      </Column>

      {/* Result count row */}
      <Skeleton shape="line" width="12rem" />

      {/* List rows */}
      <Column gap="1">
        {Array.from({ length: 8 }, (_, i) => (
          <Row key={i} gap="16" padding="16" vertical="center" borderBottom>
            <Skeleton shape="block" height={40} width={40} delay={i * 40} />
            <Skeleton shape="line" size="m" style={{ flex: "1 1 12rem" }} delay={i * 40} />
            <Skeleton shape="line" size="s" width="6rem" delay={i * 40} />
            <Skeleton shape="line" size="s" width="4rem" delay={i * 40} />
          </Row>
        ))}
      </Column>
    </Column>
  );
}
