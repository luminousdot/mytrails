import { Card, Column, Grid, Heading, Icon, type IconName, Meta, Row, Text } from "@once-ui-system/core";
import type { Metadata } from "next";
import { PostCard, PostMeta } from "../../../components/blog/PostCard";
import { PageIntro } from "../../../components/organizer/PageIntro";
import { RaceCover } from "../../../components/RaceCover";
import { TopBar } from "../../../components/TopBar";
import { localePath, locales } from "../../../i18n";
import { app } from "../../../resources/app";
import { pageLang } from "../../../i18n/server";
import { getPosts } from "../../../lib/blog";
import { getRace } from "../../../lib/races";

type Props = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang, t } = await pageLang(params);
  return Meta.generate({
    title: t.blog.title,
    description: t.blog.lead,
    baseURL: app.baseURL,
    path: localePath(lang, "/blog"),
    image: `${app.baseURL}/brand/mark-light.svg`,
    alternates: locales.map((l) => ({ hrefLang: l, href: `${app.baseURL}${localePath(l, "/blog")}` })),
  });
}

/** The blog, after the Once UI "Blog 4" block: a featured post, two ways into the calendar, then the rest. */
export default async function BlogIndex({ params }: Props) {
  const { lang, t } = await pageLang(params);
  const b = t.blog;
  const all = await Promise.all(
    (await getPosts(lang)).map(async (post) => ({ post, race: await getRace(post.coverRace) })),
  );
  const posts = all.filter((x): x is typeof x & { race: NonNullable<typeof x.race> } => x.race != null);
  const featured = posts.find((x) => x.post.featured) ?? posts[0];
  const rest = posts.filter((x) => x !== featured);

  return (
    <>
      <TopBar />
      <Column as="main" id="main" fillWidth horizontal="center" paddingX="24" paddingTop="32" paddingBottom="80">
        <Column maxWidth="l" gap="40">
          <PageIntro
            crumbs={[{ label: t.common.allRaces, href: localePath(lang, "/") }, { label: b.title }]}
            title={b.title}
            lead={b.lead}
          />

          {featured && (
            <Card
              href={localePath(lang, `/blog/${featured.post.slug}`)}
              radius="xl"
              border
              overflow="hidden"
              fillWidth
              position="relative"
              aspectRatio="16 / 7"
              m={{ aspectRatio: "4 / 3" }}
              s={{ aspectRatio: "3 / 4" }}
            >
              <Column position="absolute" top="0" left="0" right="0" bottom="0">
                <RaceCover race={featured.race} wide />
              </Column>
              {/* The photo fades into the page behind the words, in light and dark alike. */}
              <Column
                position="absolute"
                top="0"
                left="0"
                right="0"
                bottom="0"
                style={{
                  background:
                    "linear-gradient(to top, var(--page-background) 8%, color-mix(in srgb, var(--page-background) 70%, transparent) 40%, transparent 75%)",
                }}
              />
              <Column position="absolute" left="0" right="0" bottom="0" padding="32" gap="12" s={{ padding: "20" }}>
                <Text textVariant="label-strong-s" onBackground="brand-medium">
                  {b.featured}
                </Text>
                <PostMeta lang={lang} post={featured.post} />
                <Column maxWidth="40rem" gap="8">
                  <Heading as="h2" textVariant="display-strong-xs" wrap="balance">
                    {featured.post.title}
                  </Heading>
                  <Text textVariant="body-default-m" onBackground="neutral-medium" wrap="pretty">
                    {featured.post.excerpt}
                  </Text>
                </Column>
              </Column>
            </Card>
          )}

          <Grid columns="2" gap="16" s={{ columns: "1" }}>
            <ResourceCard href={localePath(lang, "/")} icon="calendar" title={b.calendarTitle} text={b.calendarText} />
            <ResourceCard href={localePath(lang, "/series")} icon="flag" title={b.seriesTitle} text={b.seriesText} />
          </Grid>

          {rest.length > 0 && (
            <Column gap="20">
              <Heading as="h2" textVariant="heading-strong-l">
                {b.recent}
              </Heading>
              <Grid columns="2" gap="16" s={{ columns: "1" }}>
                {rest.map(({ post, race }) => (
                  <PostCard key={post.slug} lang={lang} post={post} race={race} />
                ))}
              </Grid>
            </Column>
          )}
        </Column>
      </Column>
    </>
  );
}

/** One of Blog 4's resource cards, without its pattern: a way into another part of the site. */
function ResourceCard({ href, icon, title, text }: { href: string; icon: IconName; title: string; text: string }) {
  return (
    <Card href={href} radius="l" border padding="20" gap="16" vertical="center" fillWidth>
      <Row
        width="48px"
        height="48px"
        radius="m"
        background="brand-alpha-weak"
        center
        style={{ flexShrink: 0 }}
      >
        <Icon name={icon} onBackground="brand-medium" />
      </Row>
      <Column gap="4" flex={1} minWidth="0">
        <Text textVariant="heading-strong-s">{title}</Text>
        <Text textVariant="body-default-s" onBackground="neutral-medium" wrap="pretty">
          {text}
        </Text>
      </Column>
      <Icon name="chevronRight" onBackground="neutral-weak" size="s" />
    </Card>
  );
}
