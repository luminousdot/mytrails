import "server-only";

import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { getPool } from "./db";
import type { Locale } from "../i18n";

// Use the existing local subscriber file in development and Postgres on the hosted app.

const FILE = path.join(process.cwd(), "data", "newsletter", "subscribers.json");

type Subscriber = { email: string; lang: Locale; subscribed_at: string };

async function read(): Promise<Subscriber[]> {
  try {
    return JSON.parse(await readFile(FILE, "utf8")) as Subscriber[];
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw error;
  }
}

/** Adds the address once; signing up again is a quiet success. */
export async function subscribe(email: string, lang: Locale) {
  const pool = getPool();
  if (pool) {
    await pool.query(`create table if not exists newsletter_subscribers (
      email text primary key, lang text not null, subscribed_at timestamptz not null default now()
    )`);
    await pool.query("insert into newsletter_subscribers (email, lang) values ($1, $2) on conflict do nothing", [email, lang]);
    return;
  }
  const write = localWrites.then(() => subscribeLocal(email, lang));
  localWrites = write.catch(() => undefined);
  await write;
}

let localWrites = Promise.resolve();

async function subscribeLocal(email: string, lang: Locale) {
  const all = await read();
  if (all.some((s) => s.email === email)) return;
  all.push({ email, lang, subscribed_at: new Date().toISOString() });
  await mkdir(path.dirname(FILE), { recursive: true });
  const temp = `${FILE}.${process.pid}.tmp`;
  await writeFile(temp, JSON.stringify(all, null, 2) + "\n");
  await rename(temp, FILE);
}
