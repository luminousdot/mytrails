"use client";

import { Avatar, Button, Column, Dropdown, Icon, IconButton, Line, Option, Row, Text } from "@once-ui-system/core";
import { usePathname, useRouter } from "next/navigation";
import { localePath } from "../i18n";
import { useI18n } from "../i18n/I18nProvider";
import { authClient } from "../lib/auth/client";

export type Viewer = "runner" | "organizer";

/**
 * The account corner of every header. Signed out: a Sign in button that comes
 * back here. Signed in: the avatar, with who you are, the superadmin's tools
 * (the race page's runner/organiser view when `viewer` is given) and Sign out.
 */
export function AccountMenu({ viewer }: { viewer?: Viewer }) {
  const { t, lang } = useI18n();
  const h = t.raceHeader;
  const pathname = usePathname();
  const router = useRouter();
  const { data: session, isPending } = authClient.useSession();

  if (isPending) return <Avatar size="m" loading aria-hidden />;

  if (!session) {
    const href = `${localePath(lang, "/login")}?next=${encodeURIComponent(pathname)}`;
    return (
      <>
        <Row s={{ hide: true }}>
          <Button variant="secondary" size="s" prefixIcon="person" href={href}>
            {t.auth.signIn}
          </Button>
        </Row>
        <Row hide s={{ hide: false }}>
          <IconButton variant="secondary" size="m" icon="person" href={href} aria-label={t.auth.signIn} />
        </Row>
      </>
    );
  }

  const superadmin = session.user.role === "superadmin";
  // Strava runners have a placeholder address (Strava shares none), so show their name instead.
  const placeholder = session.user.email.endsWith(".invalid");
  const onSelect = async (value: string) => {
    if (value === "sign-out") {
      await authClient.signOut();
      router.refresh();
    } else if (value === "me") {
      router.push(localePath(lang, "/me"));
    } else if (value === "review") {
      router.push(localePath(lang, "/review"));
    } else if (value === "runner" || value === "organizer") {
      router.replace(value === "organizer" ? `${pathname}?as=organizer` : pathname, { scroll: false });
    }
  };

  return (
    <Dropdown
      placement="bottom-end"
      minWidth={240}
      selectedOption={viewer}
      onSelect={onSelect}
      trigger={
        <IconButton variant="ghost" size="l" aria-label={h.account} tooltip={h.account} tooltipPosition="bottom">
          <Avatar size="m" src={session.user.image ?? undefined} value={session.user.image ? undefined : initials(session.user.name || session.user.email)} aria-hidden />
        </IconButton>
      }
    >
      <Column padding="4" gap="2">
        <Column paddingX="12" paddingTop="8" paddingBottom="4" gap="2">
          <Text textVariant="body-default-xs" onBackground="neutral-weak">
            {t.auth.signedInAs}
          </Text>
          <Text textVariant="label-strong-s" truncate>
            {placeholder ? session.user.name : session.user.email}
          </Text>
        </Column>
        <Line marginY="4" />
        <Option value="me" label={t.me.menu} prefix={<Icon name="person" size="s" />} />
        {superadmin && (
          <>
            <Line marginY="4" />
            <Option value="review" label={t.review.title} prefix={<Icon name="inbox" size="s" />} />
          </>
        )}
        {superadmin && viewer && (
          <>
            <Line marginY="4" />
            <Column paddingX="12" paddingTop="4" paddingBottom="4" gap="2">
              <Text textVariant="label-strong-s">{h.superadmin}</Text>
              <Text textVariant="body-default-xs" onBackground="neutral-weak">
                {h.viewAs}
              </Text>
            </Column>
            <Option value="runner" label={h.asRunner} prefix={<Icon name="person" size="s" />} selected={viewer === "runner"} />
            <Option value="organizer" label={h.asOrganizer} prefix={<Icon name="flag" size="s" />} selected={viewer === "organizer"} />
          </>
        )}
        <Line marginY="4" />
        <Option value="sign-out" label={t.auth.signOut} prefix={<Icon name="logout" size="s" />} />
      </Column>
    </Dropdown>
  );
}

function initials(name: string): string {
  return name
    .split(/[\s@.]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join("");
}
