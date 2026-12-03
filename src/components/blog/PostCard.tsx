import { Card, Column, Heading, Row, Tag, Text } from "@once-ui-system/core";
import { localePath, type Locale } from "../../i18n";
import { formatDate, toDate } from "../../lib/race-utils";
import type { Post } from "../../lib/blog";
import type { Race } from "../../lib/types";
import { RaceCover } from "../RaceCover";

export function postDate(lang: Locale, post: Post) {
  return formatDate(lang, toDate(post.date), { day: "numeric", month: "long", year: "numeric" });
}

/** The tag and the date, above a post's title. */
export function PostMeta({ lang, post }: { lang: Locale; post: Post }) {
  return (
    <Row gap="12" vertical="center" wrap>
      <Tag size="s" tone="brand">
        {post[lang].tag}
      </Tag>
      <Text as="time" dateTime={post.date} textVariant="label-default-s" onBackground="neutral-weak">
        {postDate(lang, post)}
      </Text>
    </Row>
  );
}

/** A post in a grid: its race's photo (or drawn map), then the tag, title and excerpt. */
export function PostCard({ lang, post, race }: { lang: Locale; post: Post; race: Race }) {
  const p = post[lang];
  return (
    <Card
      href={localePath(lang, `/blog/${post.slug}`)}
      direction="column"
      radius="l"
      border
      overflow="hidden"
      fill
    >
      {/* The photo fills a fixed 16:9 box, whatever its own shape. */}
      <Column fillWidth aspectRatio="16 / 9" borderBottom position="relative" style={{ flexShrink: 0 }}>
        <Column position="absolute" top="0" left="0" right="0" bottom="0">
          <RaceCover race={race} />
        </Column>
      </Column>
      <Column padding="20" gap="12">
        <PostMeta lang={lang} post={post} />
        <Heading as="h3" textVariant="heading-strong-m" wrap="balance">
          {p.title}
        </Heading>
        <Text textVariant="body-default-s" onBackground="neutral-medium" wrap="pretty">
          {p.excerpt}
        </Text>
      </Column>
    </Card>
  );
}
