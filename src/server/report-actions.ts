"use server";

import { updateTag } from "next/cache";
import { createReport, REPORTS_TAG } from "../lib/organizer";
import { getRace } from "../lib/races";

export type ReportResult = { ok: true } | { ok: false; code: "reportShort" | "reportLong" | "reportEmail" | "broken" };

const MIN = 10;
const MAX = 2000;

/** A runner reports wrong data on a race page. Checked again here; the browser is not trusted. */
export async function reportError(input: { slug: string; message: string; email: string; website: string }): Promise<ReportResult> {
  // "website" is a field people never see; a bot that fills it gets a quiet success.
  if (input.website) return { ok: true };
  const message = input.message.trim();
  const email = input.email.trim();
  if (message.length < MIN) return { ok: false, code: "reportShort" };
  if (message.length > MAX) return { ok: false, code: "reportLong" };
  if (email && !/^\S+@\S+\.\S+$/.test(email)) return { ok: false, code: "reportEmail" };
  const race = await getRace(input.slug);
  if (!race) return { ok: false, code: "broken" };

  await createReport({
    race: { id: race.id, slug: race.slug, name: race.name },
    message,
    email: email || undefined,
    sent_at: new Date().toISOString(),
    status: "open",
  });
  updateTag(REPORTS_TAG);
  return { ok: true };
}
