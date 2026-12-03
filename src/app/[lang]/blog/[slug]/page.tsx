import { Breadcrumbs, Button, Column, Grid, Heading, HeadingLink, List, ListItem, Row, Text } from "@once-ui-system/core";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PostCard, PostMeta } from "../../../../components/blog/PostCard";
import { RaceCover } from "../../../../components/RaceCover";
import { TopBar } from "../../../../components/TopBar";
import { localePath, locales } from "../../../../i18n";
import { pageLang } from "../../../../i18n/server";
import { getPost, posts, sortedPosts, type Block } from "../../../../lib/blog";
import { getRace } from "../../../../lib/races";

type Params = Promise<{ lang: string; slug: string }>;

export async function generateStaticParams() {
  return locales.flatMap((lang) => posts.map((p) => ({ lang, slug: p.slug })));
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { lang } = await pageLang(params);
  const post = getPost((await params).slug);
  if (!post) return {};
  return { title: post[lang].title, description: post[lang].excerpt };
}

/** A post, after the Once UI "Post 1" block: title, cover, a narrow body, then more posts. */
export default async function BlogPost({ params }: { params: Params }) {
  const { lang, t } = await pageLang(params);
  const post = getPost((await params).slug);
  if (!post) notFound();
  const race = await getRace(post.coverRace);
  const p = post[lang];
  const b = t.blog;
  const related = (
    await Promise.all(
      sortedPosts()
        .filter((x) => x.slug !== post.slug)
        .slice(0, 2)
        .map(async (x) => ({ post: x, race: await getRace(x.coverRace) })),
    )
  ).filter((x): x is typeof x & { race: NonNullable<typeof x.race> } => x.race != null);

  return (
    <>
      <TopBar />
      <Column as="main" id="main" fillWidth horizontal="center" paddingX="24" paddingTop="32" paddingBottom="80" gap="48">
        <Column maxWidth="s" gap="20">
          <Breadcrumbs
            items={[
              { label: t.common.allRaces, href: localePath(lang, "/") },
              { label: b.title, href: localePath(lang, "/blog") },
              { label: p.tag },
            ]}
          />
          <PostMeta lang={lang} post={post} />
          <Heading as="h1" textVariant="display-strong-s" wrap="balance">
            {p.title}
          </Heading>
          <Text textVariant="body-default-l" onBackground="neutral-medium" wrap="pretty">
            {p.excerpt}
          </Text>
          <Text textVariant="label-default-s" onBackground="neutral-weak">
            {b.by}
          </Text>
        </Column>

        {race && (
          <Column maxWidth="m" aspectRatio="16 / 9" radius="xl" border overflow="hidden" s={{ aspectRatio: "4 / 3" }}>
            <RaceCover race={race} />
          </Column>
        )}

        <Column as="article" maxWidth="xs" gap="24">
          {p.body.map((block, i) => (
            <PostBlock key={i} block={block} lang={lang} />
          ))}
        </Column>

        {related.length > 0 && (
          <Column maxWidth="m" gap="20" paddingTop="32" borderTop>
            <Heading as="h2" textVariant="heading-strong-l">
              {b.related}
            </Heading>
            <Grid columns="2" gap="16" s={{ columns: "1" }}>
              {related.map((x) => (
                <PostCard key={x.post.slug} lang={lang} post={x.post} race={x.race} />
              ))}
            </Grid>
          </Column>
        )}
      </Column>
    </>
  );
}

function PostBlock({ block, lang }: { block: Block; lang: (typeof locales)[number] }) {
  switch (block.type) {
    case "p":
      return (
        <Text as="p" textVariant="body-default-l" onBackground="neutral-medium" wrap="pretty">
          {block.text}
        </Text>
      );
    case "h2":
      return (
        <HeadingLink id={block.id} as="h2" paddingTop="16">
          <Heading as="span" textVariant="heading-strong-l">
            {block.text}
          </Heading>
        </HeadingLink>
      );
    case "list":
      return (
        <List gap="12">
          {block.items.map((item) => (
            <ListItem key={item} textVariant="body-default-l" onBackground="neutral-medium">
              {item}
            </ListItem>
          ))}
        </List>
      );
    case "cta":
      return (
        <Row paddingTop="8">
          <Button href={localePath(lang, block.href)} suffixIcon="arrowRight">
            {block.label}
          </Button>
        </Row>
      );
  }
}
