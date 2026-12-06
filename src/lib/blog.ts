import "server-only";

import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import type { Locale } from "../i18n";

// Blog posts are MDX files in content/blog, one per language:
// <slug>.sr.mdx and <slug>.en.mdx. Frontmatter holds the card's fields, the
// rest is the post. Adding a post means adding the two files.
// Reads are cached so the pages prerender; in dev, restart the server to see
// an edited post.

const DIR = path.join(process.cwd(), "content", "blog");

export type PostMeta = {
  slug: string;
  title: string;
  excerpt: string;
  tag: string;
  date: string; // YYYY-MM-DD
  /** The race whose photo (or drawn map) is the cover. */
  coverRace: string;
  featured?: boolean;
  /** A guest writer's name; posts without one are by the mytrail.run team. */
  author?: string;
};

export type Post = PostMeta & { body: string };

/** Splits `---` frontmatter (one `key: value` per line, strings in quotes) from the MDX body. */
function parse(slug: string, file: string): Post {
  const match = file.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  if (!match) throw new Error(`content/blog/${slug}: no frontmatter`);
  const meta: Record<string, unknown> = { slug };
  for (const line of match[1].split("\n")) {
    const i = line.indexOf(":");
    if (i < 0) continue;
    const key = line.slice(0, i).trim();
    const raw = line.slice(i + 1).trim();
    meta[key] = raw === "true" ? true : raw === "false" ? false : raw.startsWith('"') ? JSON.parse(raw) : raw;
  }
  return { ...(meta as PostMeta), body: match[2] };
}

export async function getPost(lang: Locale, slug: string): Promise<Post | null> {
  "use cache";
  if (!/^[a-z0-9-]+$/.test(slug)) return null;
  try {
    return parse(slug, await readFile(path.join(DIR, `${slug}.${lang}.mdx`), "utf8"));
  } catch {
    return null;
  }
}

/** Every post in this language, newest first. */
export async function getPosts(lang: Locale): Promise<Post[]> {
  "use cache";
  const files = (await readdir(DIR)).filter((f) => f.endsWith(`.${lang}.mdx`));
  const posts = await Promise.all(files.map((f) => getPost(lang, f.slice(0, -`.${lang}.mdx`.length))));
  return posts.filter((p) => p !== null).sort((a, b) => b.date.localeCompare(a.date));
}

/** Slugs that have a post in any language, for prerendering. */
export async function getPostSlugs(): Promise<string[]> {
  "use cache";
  const files = (await readdir(DIR)).filter((f) => f.endsWith(".mdx"));
  return [...new Set(files.map((f) => f.replace(/\.[a-z]+\.mdx$/, "")))];
}
