"use client";

import { Button, Dropdown, type DropdownProps, IconButton, Avatar, Column, User, VisuallyHidden, Icon, Line, Option, Row, SegmentedControl, Text, ThemeSwitcher, useStyle } from "@once-ui-system/core";
import { usePathname, useRouter } from "next/navigation";
import { localePath, locales, switchLocale, type Locale } from "../i18n";
import { useI18n } from "../i18n/I18nProvider";
import { authClient } from "../lib/auth/client";
import { useCoachingRoles } from "../lib/coaching/useRoles";
import { palettes, type Palette } from "../resources/once-ui.config";

export type Viewer = "runner" | "organizer";

/**
 * The one control on the right of every header. The menu holds the account
 * (sign in, or who you are, My page and Sign out), the superadmin's tools
 * (review, Theme lab, and the race page's runner/organiser view when `viewer`
 * is given), and the site settings: language and light/dark. With `named` it is a
 * row with the name and address, for the foot of a side menu.
 */
export function AccountMenu({ viewer, named, placement = "bottom-end" }: { viewer?: Viewer; named?: boolean; placement?: DropdownProps["placement"] }) {
  const { t, lang } = useI18n();
  const h = t.raceHeader;
  const pathname = usePathname();
  const router = useRouter();
  const { data: session, isPending } = authClient.useSession();
  const coaching = useCoachingRoles(session?.user.id);
  const { brand, setStyle } = useStyle();
  const palette: Palette = brand === "custom" ? "sand" : "aqua";

  if (isPending) return <Avatar size="m" loading aria-hidden />;

  // Which side of coaching this page is on, if any.
  const at = (path: string) => pathname.startsWith(localePath(lang, path));
  const side = at("/coach/athletes") || at("/coach/library") ? "coach" : ["/coach/training", "/coach/profile", "/coach/feed", "/coach/goals", "/coach/messages", "/coach/settings"].some(at) ? "runner" : null;
  const superadmin = session?.user.role === "superadmin";
  // Strava runners have a placeholder address (Strava shares none), so show their name instead.
  const who = session ? (session.user.email.endsWith(".invalid") ? session.user.name : session.user.email) : "";

  const onSelect = async (value: string) => {
    if (value === "sign-in") router.push(`${localePath(lang, "/login")}?next=${encodeURIComponent(pathname)}`);
    else if (value === "sign-out") {
      await authClient.signOut();
      router.refresh();
    } else if (value === "me") router.push(localePath(lang, "/me"));
    else if (value === "coach") router.push(localePath(lang, "/coach/athletes"));
    else if (value === "training") router.push(localePath(lang, "/coach/training"));
    else if (value === "organizers") router.push(localePath(lang, "/organizers"));
    else if (value === "review") router.push(localePath(lang, "/review"));
    else if (value === "theme") router.push(localePath(lang, "/theme"));
    else if (value === "runner" || value === "organizer") {
      router.replace(value === "organizer" ? `${pathname}?as=organizer` : pathname, { scroll: false });
    }
  };

  const preferences = (
    <>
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
          <Row paddingX="12" paddingY="4" vertical="center" horizontal="between" gap="12">
            <Text textVariant="label-default-s">{t.nav.palette}</Text>
            <SegmentedControl
              fillWidth={false}
              compact
              sliding={false}
              semantics="radio"
              aria-label={t.nav.palette}
              value={palette}
              onValueChange={(v) => setStyle(palettes[v as Palette])}
              buttons={[
                { value: "aqua", label: t.nav.paletteAqua },
                { value: "sand", label: t.nav.paletteSand },
              ]}
            />
          </Row>
    </>
  );

  const signIn = localePath(lang, "/login") + "?next=" + encodeURIComponent(pathname);
  if (!session) return (
    <Row gap="4" vertical="center">
      <Dropdown placement="bottom-end" trigger={
        <IconButton icon="settings" size="m" variant="ghost" aria-label={t.nav.preferences} tooltip={t.nav.preferences} />
      }>
        <Column padding="4">
          {/* Phones have no room for Sign in in the bar, so it moves in here. */}
          <Row hide s={{ hide: false }} paddingX="4" paddingY="4">
            <Button fillWidth size="m" variant="secondary" href={signIn}>{t.auth.signIn}</Button>
          </Row>
          {preferences}
        </Column>
      </Dropdown>
      <Row s={{ hide: true }}>
        <Button size="m" variant="tertiary" href={signIn}>{t.auth.signIn}</Button>
      </Row>
      <Button size="m" href={localePath(lang, "/login") + "?mode=signup&next=" + encodeURIComponent(pathname)}>{t.auth.signUp}</Button>
    </Row>
  );

  return (
    <User
      placement={placement}
      minWidth={264}
      {...(named && { name: session.user.name || who, subline: session.user.name && who !== session.user.name ? who : undefined })}
      onSelect={onSelect}
      // Once UI's Avatar throws if it gets both a photo and initials, so pass only one.
      avatarProps={
        session?.user.image
          ? { src: session.user.image }
          : { value: session ? initials(session.user.name || session.user.email) : undefined }
      }
      dropdown={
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
              {!coaching.coach && coaching.athlete && (
                <Option value="training" label={t.coaching.menu.myPlan} prefix={<Icon name="calendar" size="s" />} />
              )}
            </>
          ) : (
            <Option value="sign-in" label={t.auth.signIn} prefix={<Icon name="person" size="s" />} />
          )}
          {/* On phones the top bar has no room for it, so organisers find their page here. */}
          <Option value="organizers" label={t.nav.organizers} prefix={<Icon name="people" size="s" />} />

          {/* A coach can look at both sides of coaching, also before anyone coaches them. */}
          {coaching.coach && (
            <>
              <Line marginY="4" />
              <Column paddingX="12" paddingTop="4" paddingBottom="4" gap="2">
                <Text textVariant="label-strong-s">{t.coaching.menu.coachSide}</Text>
                <Text textVariant="body-default-xs" onBackground="neutral-weak">{t.coaching.menu.view}</Text>
              </Column>
              <Option value="coach" label={t.coaching.menu.asCoach} prefix={<Icon name="book" size="s" />} selected={side === "coach"} />
              <Option value="training" label={t.coaching.menu.asRunner} prefix={<Icon name="calendar" size="s" />} selected={side === "runner"} />
            </>
          )}

          {superadmin && (
            <>
              <Line marginY="4" />
              <Option value="review" label={t.dashboard.admin} prefix={<Icon name="inbox" size="s" />} />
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
          {preferences}

          {session && (
            <>
              <Line marginY="4" />
              <Option value="sign-out" label={t.auth.signOut} prefix={<Icon name="logout" size="s" />} />
            </>
          )}
        </Column>
      }
    >
      <VisuallyHidden>{h.account}</VisuallyHidden>
    </User>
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
