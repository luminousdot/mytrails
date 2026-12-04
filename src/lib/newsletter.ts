import "server-only";

import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import type { Locale } from "../i18n";

// Newsletter sign-ups. There's no mailing service yet, so for now they're kept
// in a JSON file on the server (data/newsletter/, never committed). Moving to
// a real service means changing this file, not the form.

const FILE = path.join(process.cwd(), "data", "newsletter", "subscribers.json");

type Subscriber = { email: string; lang: Locale; subscribed_at: string };

async function read(): Promise<Subscriber[]> {
  try {
    return JSON.parse(await readFile(FILE, "utf8")) as Subscriber[];
  } catch {
    return [];
  }
}

/** Adds the address once; signing up again is a quiet success. */
export async function subscribe(email: string, lang: Locale) {
  const all = await read();
  if (all.some((s) => s.email === email)) return;
  all.push({ email, lang, subscribed_at: new Date().toISOString() });
  await mkdir(path.dirname(FILE), { recursive: true });
  await writeFile(FILE, JSON.stringify(all, null, 2) + "\n");
}
