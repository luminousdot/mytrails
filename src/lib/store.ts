import "server-only";

import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { get, put } from "@vercel/blob";
import { getPool } from "./db";

/**
 * Where the organiser tools keep their documents and uploads.
 *
 * Documents (submissions, published races, reports, organiser tracks) are JSON
 * under a key such as "submissions" or "profiles/<race id>": rows of one
 * Postgres table when DATABASE_URL is set (Vercel), files in data/organizer/
 * otherwise. Uploads go to a private Vercel Blob store when one is connected
 * (BLOB_STORE_ID with OIDC, or BLOB_READ_WRITE_TOKEN), otherwise to
 * public/uploads/. Either way their address is /uploads/<id>/<file>: on
 * Vercel the route in app/uploads serves them from Blob.
 */

const DIR = path.join(process.cwd(), "data", "organizer");
const UPLOADS = path.join(process.cwd(), "public", "uploads");

/** True when uploads live in Vercel Blob rather than in public/uploads. */
export const blobUploads = () => !!(process.env.BLOB_STORE_ID || process.env.BLOB_READ_WRITE_TOKEN);

let table: Promise<unknown> | null = null;

function ensureTable() {
  const pool = getPool()!;
  table ??= pool.query(
    "create table if not exists organizer_docs (key text primary key, value jsonb not null, updated_at timestamptz not null default now())",
  );
  return table;
}

export async function readDoc<T>(key: string, fallback: T): Promise<T> {
  const pool = getPool();
  if (pool) {
    await ensureTable();
    const { rows } = await pool.query<{ value: T }>("select value from organizer_docs where key = $1", [key]);
    return rows[0]?.value ?? fallback;
  }
  try {
    return JSON.parse(await readFile(path.join(DIR, `${key}.json`), "utf8")) as T;
  } catch {
    return fallback;
  }
}

export async function writeDoc(key: string, data: unknown): Promise<void> {
  const pool = getPool();
  if (pool) {
    await ensureTable();
    await pool.query(
      "insert into organizer_docs (key, value) values ($1, $2::jsonb) on conflict (key) do update set value = excluded.value, updated_at = now()",
      [key, JSON.stringify(data)],
    );
    return;
  }
  const file = path.join(DIR, `${key}.json`);
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, JSON.stringify(data, null, 2) + "\n");
}

/** Saves an upload as uploads/<id>/<fileName> and returns its address, /uploads/<id>/<fileName>. */
export async function saveUpload(id: string, fileName: string, file: File): Promise<string> {
  const address = `/uploads/${id}/${fileName}`;
  if (blobUploads()) {
    await put(address.slice(1), file, { access: "private", allowOverwrite: true, contentType: file.type || undefined });
    return address;
  }
  const dir = path.join(UPLOADS, id);
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, fileName), Buffer.from(await file.arrayBuffer()));
  return address;
}

/** An upload from Blob by its address, or null. For the /uploads route and readUploadText. */
export async function getBlobUpload(address: string) {
  const result = await get(address.replace(/^\//, ""), { access: "private" }).catch(() => null);
  return result?.statusCode === 200 ? result : null;
}

/** The text of an upload saved by saveUpload, or "" when it can't be read. */
export async function readUploadText(address: string): Promise<string> {
  try {
    if (blobUploads()) {
      const blob = await getBlobUpload(address);
      return blob ? await new Response(blob.stream).text() : "";
    }
    return await readFile(path.join(process.cwd(), "public", address), "utf8");
  } catch {
    return "";
  }
}
