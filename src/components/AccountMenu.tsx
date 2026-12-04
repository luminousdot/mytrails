"use client";

import { Avatar, Column, Dropdown, Icon, IconButton, Line, Option, Row, SegmentedControl, Text, ThemeSwitcher } from "@once-ui-system/core";
import { usePathname, useRouter } from "next/navigation";
import { localePath, locales, switchLocale, type Locale } from "../i18n";
import { useI18n } from "../i18n/I18nProvider";
import { authClient } from "../lib/auth/client";

export type Viewer = "runner" | "organizer";

/**
 * The one control on the right of every header. The menu holds the account
 * (sign in, or who you are, My page and Sign out), the superadmin's tools
 * (review, Theme lab, and the race page's runner/organiser view when `viewer`
 * is given), and the site settings: language and light/dark.
 */
export function AccountMenu({ viewer }: { viewer?: Viewer }) {
  const { t, lang } = useI18n();
  const h = t.raceHeader;
  const pathname = usePathname();
  const router = useRouter();
  const { data: session, isPending } = authClient.useSession();

  if (isPending) return <Avatar size="m" loading aria-hidden />;

  const superadmin = session?.user.role === "superadmin";
  // Strava runners have a placeholder address (Strava shares none), so show their name instead.
  const who = session ? (session.user.email.endsWith(".invalid") ? session.user.name : session.user.email) : "";

  const onSelect = async (value: string) => {
    if (value === "sign-in") router.push(`${localePath(lang, "/login")}?next=${encodeURIComponent(pathname)}`);
    else if (value === "sign-out") {
      await authClient.signOut();
      router.refresh();
    } else if (value === "me") router.push(localePath(lang, "/me"));
    else if (value === "organizers") router.push(localePath(lang, "/organizers"));
    else if (value === "review") router.push(localePath(lang, "/review"));
    else if (value === "theme") router.push(localePath(lang, "/theme"));
    else if (value === "runner" || value === "organizer") {
      router.replace(value === "organizer" ? `${pathname}?as=organizer` : pathname, { scroll: false });
    }
  };

  return (
    <Dropdown
      placement="bottom-end"
      minWidth={264}
      selectedOption={viewer}
      onSelect={onSelect}
      trigger={
        <IconButton variant="ghost" size="l" aria-label={h.account} tooltip={h.account} tooltipPosition="bottom">
          {session ? (
            <Avatar
              size="m"
              src={session.user.image ?? undefined}
              value={session.user.image ? undefined : initials(session.user.name || session.user.email)}
              aria-hidden
            />
          ) : (
            <Avatar size="m" empty aria-hidden />
          )}
        </IconButton>
      }
    >
      <Column padding="4" gap="2">
        {session ? (
          <>
            <Column paddingX="12" paddingTop="8" paddingBottom="4" gap="2">
              <Text textVariant="body-default-xs" onBackground="neutral-weak">
                {t.auth.signedInAs}
              </Text>
              <Text textVariant="label-strong-s" truncate>
                {who}
              </Text>
            </Column>
            <Line marginY="4" />
            <Option value="me" label={t.me.menu} prefix={<Icon name="person" size="s" />} />
          </>
        ) : (
          <Option value="sign-in" label={t.auth.signIn} prefix={<Icon name="person" size="s" />} />
        )}
        {/* On phones the top bar has no room for it, so organisers find their page here. */}
        <Option value="organizers" label={t.nav.organizers} prefix={<Icon name="people" size="s" />} />

        {superadmin && (
          <>
            <Line marginY="4" />
            <Option value="review" label={t.review.title} prefix={<Icon name="inbox" size="s" />} />
            <Option value="theme" label={t.nav.themeLab} prefix={<Icon name="swatch" size="s" />} />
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
        <Row paddingX="12" paddingY="4" vertical="center" horizontal="between" gap="12">
          <Text textVariant="label-default-s">{t.nav.language}</Text>
          <SegmentedControl
            fillWidth={false}
            compact
            sliding={false}
            semantics="radio"
            aria-label={t.nav.language}
            value={lang}
            // Keep the race page's ?as=organizer view across the switch.
            onValueChange={(v) => router.push(switchLocale(pathname, v as Locale) + window.location.search)}
            buttons={locales.map((l) => ({ value: l, label: l.toUpperCase() }))}
          />
        </Row>
        <Row paddingX="12" paddingY="4" vertical="center" horizontal="between" gap="12">
          <Text textVariant="label-default-s">{t.nav.theme}</Text>
          <ThemeSwitcher labels={{ system: t.nav.themeSystem, light: t.nav.themeLight, dark: t.nav.themeDark }} />
        </Row>

        {session && (
          <>
            <Line marginY="4" />
            <Option value="sign-out" label={t.auth.signOut} prefix={<Icon name="logout" size="s" />} />
          </>
        )}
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
