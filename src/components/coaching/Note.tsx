"use client";

import { Column, Icon, Row, Text } from "@once-ui-system/core";
import type { ComponentProps } from "react";

/** A short message inside a panel, read out when it appears. Neutral on purpose: it isn't an error. */
export function Note({ icon, children, action }: { icon: ComponentProps<typeof Icon>["name"]; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <Row fillWidth background="neutral-alpha-weak" radius="m" paddingX="16" paddingY="12" gap="12" vertical="center" wrap>
      <Icon name={icon} onBackground="brand-medium" size="s" />
      <Column flex={1} minWidth="200px"><Text textVariant="body-default-m">{children}</Text></Column>
      {action}
    </Row>
  );
}
