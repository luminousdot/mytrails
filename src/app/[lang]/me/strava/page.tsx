import {
  Avatar,
  Background,
  Button,
  Column,
  EmptyState,
  Grid,
  Heading,
  Icon,
  Row,
  Skeleton,
  SmartLink,
  Tag,
  Text,
} from "@once-ui-system/core";
import type { Metadata } from "next";
import Image from "next/image";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { TopBar } from "../../../../components/TopBar";
import { fill, intlLocale, localePath, plural, type Dictionary, type Locale } from "../../../../i18n";
import { pageLang } from "../../../../i18n/server";
import { getSession } from "../../../../lib/auth/session";
import { getStravaProfile, type Activity, type Club, type Gear, type StravaProfile, type Totals } from "../../../../lib/strava/api";

type Props = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { t } = await pageLang(params);
  return { title: t.me.title, robots: { index: false, follow: false } };
}

// Reads the session cookie and the runner's live Strava data, so it renders at request time.
export default async function MePage({ params }: Props) {
  await pageLang(params);
  return (
    <>
      <TopBar />
      <Suspense fallback={<Loading />}>
        <Me params={params} />
      </Suspense>
    </>
  );
}

async function Me({ params }: Props) {
  const { lang, t } = await pageLang(params);
  const session = await getSession();
  if (!session) redirect(`${localePath(lang, "/login")}?next=${encodeURIComponent(localePath(lang, "/me/strava"))}`);

  const result = await getStravaProfile();
  if (result.kind !== "ok") {
    const connect = result.kind === "not-connected";
    return (
      <Column as="main" id="main" fillWidth flex={1} center paddingX="16" paddingY="80">
        <Column maxWidth="32rem" background="surface" border radius="l" padding="32">
          <EmptyState
            icon={connect ? "shoe" : "warning"}
            title={connect ? t.me.notConnected : t.me.error}
            description={connect ? t.me.notConnectedLead : t.me.errorLead}
            action={
              <Button
                variant="secondary"
                href={connect ? `${localePath(lang, "/login")}?next=${encodeURIComponent(localePath(lang, "/me/strava"))}` : localePath(lang, "/me/strava")}
              >
                {connect ? t.auth.strava : t.me.retry}
              </Button>
            }
          />
        </Column>
      </Column>
    );
  }

  return <Profile lang={lang} t={t} p={result.profile} />;
}

function Profile({ lang, t, p }: { lang: Locale; t: Dictionary; p: StravaProfile }) {
  const m = t.me;
  const place = [p.city, p.country].filter(Boolean).join(", ");
  return (
    <Column as="main" id="main" fillWidth horizontal="center" paddingX="16" paddingBottom="80">
      <Column maxWidth="l" gap="40">
        {/* Cover and identity, Profile2 style: the photo overlaps a quiet brand banner. */}
        <Column fillWidth>
          <Column fillWidth height="160" radius="l" overflow="hidden" border marginTop="24" s={{ height: "104" }}>
            <Background
              position="absolute"
              top="0"
              left="0"
              fill
              pointerEvents="none"
              gradient={{ display: true, x: "20%", y: "0%", width: "120%", height: "200%", colorStart: "brand-alpha-strong", colorEnd: "static-transparent" }}
              lines={{ display: true, size: "16", thickness: 1, angle: 45, color: "brand-alpha-weak", opacity: 60 }}
            />
          </Column>
          <Row fillWidth gap="24" paddingX="24" vertical="end" horizontal="between" s={{ direction: "column", horizontal: "start", paddingX: "8", gap: "16" }}>
            <Row gap="20" vertical="end" s={{ direction: "column", horizontal: "start", gap: "12" }}>
              <Column style={{ marginTop: "-3rem" }} radius="full" border="surface" borderWidth={2} background="surface">
                <Avatar size="xl" src={stravaImage(p.image)} value={stravaImage(p.image) ? undefined : initials(p.name)} />
              </Column>
              <Column gap="4" paddingBottom="4">
                <Heading as="h1" textVariant="heading-strong-xl">
                  {p.name}
                </Heading>
                <Text textVariant="body-default-s" onBackground="neutral-weak">
                  {[place, p.since ? fill(m.since, { year: new Date(p.since).getFullYear() }) : ""].filter(Boolean).join(" · ")}
                </Text>
              </Column>
            </Row>
            <Button variant="secondary" size="s" suffixIcon="arrowUpRight" href={`https://www.strava.com/athletes/${p.id}`}>
              {m.onStrava}
            </Button>
          </Row>
          <Column paddingX="24" paddingTop="16" s={{ hide: true }}>
            <Text textVariant="body-default-m" onBackground="neutral-weak">
              {m.lead}
            </Text>
          </Column>
        </Column>

        <Grid columns="3" gap="16" s={{ columns: "1" }}>
          <Stat lang={lang} t={t} label={m.thisYear} totals={p.ytd} highlight />
          <Stat lang={lang} t={t} label={m.lastWeeks} totals={p.recent} />
          <Stat lang={lang} t={t} label={m.allTime} totals={p.all} />
        </Grid>

        <Grid columns="3" gap="24" m={{ columns: "1" }}>
          <Column gap="12" style={{ gridColumn: "span 2" }}>
            <SectionTitle>{m.recent}</SectionTitle>
            <Runs lang={lang} t={t} runs={p.runs} />
          </Column>
          <Column gap="24">
            <Column gap="12">
              <SectionTitle>{m.shoes}</SectionTitle>
              <Shoes lang={lang} t={t} shoes={p.shoes} />
            </Column>
            <Column gap="12">
              <SectionTitle>{m.clubs}</SectionTitle>
              <Clubs lang={lang} t={t} clubs={p.clubs} />
            </Column>
          </Column>
        </Grid>

        <Row fillWidth gap="16" horizontal="between" vertical="center" paddingTop="24" borderTop s={{ direction: "column", horizontal: "start" }}>
          <Column gap="4" maxWidth="40rem">
            <Text textVariant="body-default-s" onBackground="neutral-weak" wrap="pretty">
              {m.privacy}
            </Text>
            <Text textVariant="body-default-s" onBackground="neutral-weak" wrap="pretty">
              {m.next}
            </Text>
          </Column>
          {/* Strava's "Powered by Strava" logo, unchanged: dark ink in light theme, white in dark. */}
          <a href="https://www.strava.com" aria-label={m.poweredBy}>
            <Image className="strava-light" src="/brand/strava/powered-by-black.svg" alt="" width={146} height={15} unoptimized />
            <Image className="strava-dark" src="/brand/strava/powered-by-white.svg" alt="" width={146} height={15} unoptimized />
          </a>
        </Row>
      </Column>
    </Column>
  );
}

/** Shaped like the page while Strava answers. */
function Loading() {
  return (
    <Column as="main" id="main" fillWidth horizontal="center" paddingX="16" paddingBottom="80" aria-busy>
      <Column maxWidth="l" gap="40">
        <Skeleton shape="block" height="160" marginTop="24" />
        <Grid columns="3" gap="16" s={{ columns: "1" }}>
          <Skeleton shape="block" height="128" />
          <Skeleton shape="block" height="128" />
          <Skeleton shape="block" height="128" />
        </Grid>
        <Skeleton shape="block" height="20rem" />
      </Column>
    </Column>
  );
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <Text as="h2" textVariant="heading-strong-m">
      {children}
    </Text>
  );
}

function Stat({ lang, t, label, totals, highlight }: { lang: Locale; t: Dictionary; label: string; totals: Totals; highlight?: boolean }) {
  const n = new Intl.NumberFormat(intlLocale[lang], { maximumFractionDigits: 0 });
  return (
    <Column gap="16" padding="20" radius="l" border={highlight ? "brand-alpha-medium" : true} background={highlight ? "brand-alpha-weak" : "surface"}>
      <Text textVariant="label-default-s" onBackground="neutral-weak">
        {label}
      </Text>
      <Row gap="8" style={{ alignItems: "baseline" }}>
        <Text textVariant="display-strong-xs" data-tabular>
          {n.format(totals.distance / 1000)}
        </Text>
        <Text textVariant="label-default-m" onBackground="neutral-weak">
          {t.me.km}
        </Text>
      </Row>
      <Row gap="12" wrap>
        <Text textVariant="body-default-s" data-tabular>
          {n.format(totals.elevation)} m {t.me.climb}
        </Text>
        <Text textVariant="body-default-s" onBackground="neutral-weak" data-tabular>
          {plural(lang, totals.count, t.me.runs)}
        </Text>
        <Text textVariant="body-default-s" onBackground="neutral-weak" data-tabular>
          {fill(t.me.time, { h: n.format(totals.movingTime / 3600) })}
        </Text>
      </Row>
    </Column>
  );
}

function Runs({ lang, t, runs }: { lang: Locale; t: Dictionary; runs: Activity[] }) {
  if (runs.length === 0) {
    return (
      <Column background="surface" border radius="l" padding="32">
        <EmptyState icon="shoe" title={t.me.recentEmpty} />
      </Column>
    );
  }
  const day = new Intl.DateTimeFormat(intlLocale[lang], { day: "numeric", month: "short" });
  const km = new Intl.NumberFormat(intlLocale[lang], { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const m = new Intl.NumberFormat(intlLocale[lang], { maximumFractionDigits: 0 });
  return (
    <Column as="ul" background="surface" border radius="l">
      {runs.map((r, i) => (
        <Row as="li" key={r.id} borderTop={i > 0} paddingX="20" paddingY="16" gap="16" vertical="center" horizontal="between">
          <Column gap="4" minWidth="0">
            <Row gap="8" vertical="center" minWidth="0">
              <SmartLink href={`https://www.strava.com/activities/${r.id}`}>
                <Text textVariant="label-strong-m" onBackground="neutral-strong" truncate>
                  {r.name}
                </Text>
              </SmartLink>
              {r.trail && (
                <Tag size="s" tone="brand">
                  {t.me.trail}
                </Tag>
              )}
            </Row>
            <Text textVariant="body-default-s" onBackground="neutral-weak" data-tabular>
              {day.format(new Date(r.date))} · {duration(r.movingTime)}
            </Text>
          </Column>
          <Column horizontal="end" gap="4">
            <Text textVariant="label-strong-m" data-tabular>
              {km.format(r.distance / 1000)} {t.me.km}
            </Text>
            <Text textVariant="body-default-s" onBackground="neutral-weak" data-tabular>
              {m.format(r.elevation)} m {t.me.climb}
            </Text>
          </Column>
        </Row>
      ))}
    </Column>
  );
}

function Shoes({ lang, t, shoes }: { lang: Locale; t: Dictionary; shoes: Gear[] }) {
  if (shoes.length === 0) return <Muted>{t.me.shoesEmpty}</Muted>;
  const km = new Intl.NumberFormat(intlLocale[lang], { maximumFractionDigits: 0 });
  return (
    <Column as="ul" background="surface" border radius="l">
      {shoes.map((s, i) => (
        <Row as="li" key={s.id} borderTop={i > 0} paddingX="16" paddingY="12" gap="12" vertical="center" horizontal="between">
          <Row gap="12" vertical="center" minWidth="0">
            <Icon name="shoe" size="s" onBackground={s.retired ? "neutral-weak" : "brand-medium"} />
            <Column gap="2" minWidth="0">
              <Text textVariant="label-default-s" onBackground={s.retired ? "neutral-weak" : "neutral-strong"} truncate>
                {s.name}
              </Text>
              {(s.primary || s.retired) && (
                <Text textVariant="body-default-xs" onBackground="neutral-weak">
                  {s.retired ? t.me.retired : t.me.primary}
                </Text>
              )}
            </Column>
          </Row>
          <Text textVariant="label-default-s" onBackground="neutral-weak" data-tabular style={{ whiteSpace: "nowrap" }}>
            {km.format(s.distance / 1000)} {t.me.km}
          </Text>
        </Row>
      ))}
    </Column>
  );
}

function Clubs({ lang, t, clubs }: { lang: Locale; t: Dictionary; clubs: Club[] }) {
  if (clubs.length === 0) return <Muted>{t.me.clubsEmpty}</Muted>;
  return (
    <Column as="ul" background="surface" border radius="l">
      {clubs.map((c, i) => (
        <Row as="li" key={c.id} borderTop={i > 0} paddingX="16" paddingY="12" gap="12" vertical="center">
          <Avatar size="s" src={stravaImage(c.image)} value={stravaImage(c.image) ? undefined : initials(c.name)} />
          <Column gap="2" minWidth="0">
            <SmartLink href={c.url}>
              <Text textVariant="label-default-s" onBackground="neutral-strong" truncate>
                {c.name}
              </Text>
            </SmartLink>
            {c.members > 0 && (
              <Text textVariant="body-default-xs" onBackground="neutral-weak">
                {plural(lang, c.members, t.me.members)}
              </Text>
            )}
          </Column>
        </Row>
      ))}
    </Column>
  );
}

function Muted({ children }: { children: React.ReactNode }) {
  return (
    <Column background="surface" border radius="l" padding="16">
      <Text textVariant="body-default-s" onBackground="neutral-weak">
        {children}
      </Text>
    </Column>
  );
}

/** Only photos from the host next.config allows; anything else falls back to initials. */
function stravaImage(src?: string): string | undefined {
  return src && new URL(src).hostname === "dgalywyr863hv.cloudfront.net" ? src : undefined;
}

function duration(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const min = Math.round((seconds % 3600) / 60);
  return h > 0 ? `${h}:${String(min).padStart(2, "0")} h` : `${min} min`;
}

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");
}
