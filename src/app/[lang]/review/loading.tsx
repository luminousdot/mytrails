import { Column, Skeleton } from "@once-ui-system/core";

/** Keeps ModerationShell stable while superadmin review pages stream. */
export default function ReviewLoading() {
  return (
    <Column gap="20" fillWidth aria-busy="true">
      <Skeleton shape="line" size="xl" width="16rem" />
      <Skeleton shape="block" height="104" />
      <Skeleton shape="block" height="24rem" />
    </Column>
  );
}
