import { Breadcrumbs, Button, Column, Grid, Heading, Meta, Row, Schema, Text } from "@once-ui-system/core";
import { createMdxComponents } from "@once-ui-system/core/mdx";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { compileMDX } from "next-mdx-remote/rsc";
import { PostCard, PostMeta } from "../../../../components/blog/PostCard";
import { RaceCover } from "../../../../components/RaceCover";
import { TopBar } from "../../../../components/TopBar";
import { localePath, locales, type Locale } from "../../../../i18n";
import { getDictionary } from "../../../../i18n";
import { pageLang } from "../../../../i18n/server";
import { getPost, getPostSlugs, getPosts, type Post } from "../../../../lib/blog";
import { getRace } from "../../../../lib/races";
import { app } from "../../../../resources/app";

type Params = Promise<{ lang: string; slug: string }>;

export async function generateStaticParams() {
  const slugs = await getPostSlugs();
  return locales.flatMap((lang) => slugs.map((slug) => ({ lang, slug })));
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { lang } = await pageLang(params);
  const { slug } = await params;
  const post = await getPost(lang, slug);
  if (!post) return {};
  const race = await getRace(post.coverRace);
  return Meta.generate({
    title: post.title,
    description: post.excerpt,
    baseURL: app.baseURL,
    path: localePath(lang, `/blog/${slug}`),
    type: "article",
    publishedTime: post.date,
    image: race?.cover?.url ?? `${app.baseURL}/brand/mark-light.svg`,
    author: { name: post.author ?? getDictionary(lang).blog.by },
    alternates: locales.map((l) => ({ hrefLang: l, href: `${app.baseURL}${localePath(l, `/blog/${slug}`)}` })),
  });
}

/** A post, after the Once UI "Post 1" block: title, cover, a narrow MDX body, then more posts. */
export default async function BlogPost({ params }: { params: Params }) {
  const { lang, t } = await pageLang(params);
  const { slug } = await params;
  const post = await getPost(lang, slug);
  if (!post) notFound();
  const b = t.blog;
  const race = await getRace(post.coverRace);
  const { content } = await compileMDX({ source: post.body, components: components(lang) });
  const related = await withRaces((await getPosts(lang)).filter((x) => x.slug !== slug).slice(0, 2));

  return (
    <>
      <TopBar />
      {/* What search engines read about the post: a BlogPosting with its date, author and image. */}
      <Schema
        as="blogPosting"
        title={post.title}
        description={post.excerpt}
        baseURL={app.baseURL}
        path={localePath(lang, `/blog/${slug}`)}
        datePublished={post.date}
        image={race?.cover?.url}
        author={{ name: post.author ?? b.by }}
      />
      <Column as="main" id="main" fillWidth horizontal="center" paddingX="24" paddingTop="32" paddingBottom="80" gap="48">
        <Column maxWidth="s" gap="20">
          <Breadcrumbs
            items={[
              { label: t.common.allRaces, href: localePath(lang, "/") },
              { label: b.title, href: localePath(lang, "/blog") },
              { label: post.tag },
            ]}
          />
          <PostMeta lang={lang} post={post} />
          <Heading as="h1" textVariant="display-strong-s" wrap="balance">
            {post.title}
          </Heading>
          <Text textVariant="body-default-l" onBackground="neutral-medium" wrap="pretty">
            {post.excerpt}
          </Text>
          <Text textVariant="label-default-s" onBackground="neutral-weak">
            {post.author ?? b.by}
          </Text>
        </Column>

        {race && (
          <Column maxWidth="m" aspectRatio="16 / 9" radius="xl" border overflow="hidden" s={{ aspectRatio: "4 / 3" }}>
            <RaceCover race={race} big />
          </Column>
        )}

        <Column as="article" maxWidth="xs">
          {content}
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

async function withRaces(posts: Post[]) {
  const all = await Promise.all(posts.map(async (post) => ({ post, race: await getRace(post.coverRace) })));
  return all.filter((x): x is typeof x & { race: NonNullable<typeof x.race> } => x.race != null);
}

/**
 * Once UI's MDX elements, plus what posts can use by name. `<Cta href="/…">`
 * is a button to a page of ours, in the reader's language.
 */
function components(lang: Locale) {
  return createMdxComponents({
    Cta: ({ href, children }: { href: string; children: React.ReactNode }) => (
      <Row paddingTop="16">
        <Button href={localePath(lang, href)} suffixIcon="arrowRight">
          {children}
        </Button>
      </Row>
    ),
  });
}
