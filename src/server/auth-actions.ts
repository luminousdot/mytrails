"use server";

import { randomInt, timingSafeEqual } from "node:crypto";

/**
 * Email one-time codes for the sign-in screen.
 *
 * A stand-in until real accounts land: codes live in this process's memory
 * and are printed to the server log instead of emailed, and a correct code
 * does not start a session yet. The screen talks only to these two
 * functions, so the real auth library replaces them without touching the UI.
 */

const TTL_MS = 10 * 60 * 1000;
const MAX_TRIES = 5;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type Pending = { code: string; expires: number; tries: number };
const pending = (globalThis as { __mytrailsCodes?: Map<string, Pending> }).__mytrailsCodes ?? new Map<string, Pending>();
(globalThis as { __mytrailsCodes?: Map<string, Pending> }).__mytrailsCodes = pending;

export type RequestResult = { ok: true } | { ok: false; error: "email" | "failed" };
export type VerifyResult = { ok: true } | { ok: false; error: "code" | "failed" };

export async function requestCode(rawEmail: string): Promise<RequestResult> {
  const email = rawEmail.trim().toLowerCase();
  if (!EMAIL.test(email)) return { ok: false, error: "email" };
  if (process.env.NODE_ENV === "production") return { ok: false, error: "failed" };
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  pending.set(email, { code, expires: Date.now() + TTL_MS, tries: 0 });
  console.info(`[auth] sign-in code for ${email}: ${code}`);
  return { ok: true };
}

export async function verifyCode(rawEmail: string, rawCode: string): Promise<VerifyResult> {
  const email = rawEmail.trim().toLowerCase();
  const entry = pending.get(email);
  const code = rawCode.replace(/\D/g, "");
  if (!entry || entry.expires < Date.now() || entry.tries >= MAX_TRIES || code.length !== 6) {
    return { ok: false, error: "code" };
  }
  entry.tries += 1;
  if (!timingSafeEqual(Buffer.from(code), Buffer.from(entry.code))) return { ok: false, error: "code" };
  pending.delete(email);
  return { ok: true };
}
