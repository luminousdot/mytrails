import "server-only";

import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { getPool } from "./db";
import type { Locale } from "../i18n";
import type { ToolName } from "./tool-inputs";

// Who asked for a tool's results by email: Postgres on the hosted app, a local
// file in development (like the newsletter list).

const FILE = path.join(process.cwd(), "data", "tool-leads", "leads.json");

type Lead = { email: string; tool: ToolName; lang: Locale; signed_in: boolean; at: string };

export async function saveLead(lead: Omit<Lead, "at">) {
  const pool = getPool();
  if (pool) {
    await pool.query(`create table if not exists tool_leads (
      id bigserial primary key, email text not null, tool text not null, lang text not null,
      signed_in boolean not null default false, at timestamptz not null default now()
    )`);
    await pool.query("insert into tool_leads (email, tool, lang, signed_in) values ($1, $2, $3, $4)", [lead.email, lead.tool, lead.lang, lead.signed_in]);
    return;
  }
  const write = localWrites.then(async () => {
    let all: Lead[] = [];
    try {
      all = JSON.parse(await readFile(FILE, "utf8")) as Lead[];
    } catch {}
    all.push({ ...lead, at: new Date().toISOString() });
    await mkdir(path.dirname(FILE), { recursive: true });
    const temp = `${FILE}.${process.pid}.tmp`;
    await writeFile(temp, JSON.stringify(all, null, 2) + "\n");
    await rename(temp, FILE);
  });
  localWrites = write.catch(() => undefined);
  await write;
}

let localWrites = Promise.resolve();

/** How many reports this address asked for in the last hour, to stop the form being used to spam someone. */
export async function recentCount(email: string): Promise<number> {
  const pool = getPool();
  if (!pool) return 0;
  try {
    const { rows } = await pool.query("select count(*)::int as n from tool_leads where email = $1 and at > now() - interval '1 hour'", [email]);
    return rows[0]?.n ?? 0;
  } catch {
    return 0;
  }
}
