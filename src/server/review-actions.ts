"use server";

import { updateTag } from "next/cache";
import { markReportDone, PUBLISHED_TAG, REPORTS_TAG, reviewSubmission, SUBMISSIONS_TAG } from "../lib/organizer";
import { isSuperadmin } from "../lib/auth/session";
import { getListedRace } from "../lib/races";

export type ReviewResult =
  | { ok: true; slug?: string }
  | { ok: false; code: "devOnly" | "needNote" | "failed"; detail?: string };

// Only the superadmin reviews; the page checks too, but actions can be called directly.
const enabled = () => isSuperadmin();

export async function decide(id: string, decision: "approved" | "rejected", note: string): Promise<ReviewResult> {
  if (!(await enabled())) return { ok: false, code: "devOnly" };
  if (decision === "rejected" && !note.trim()) return { ok: false, code: "needNote" };
  try {
    const s = await reviewSubmission(id, decision, note.trim(), getListedRace);
    updateTag(SUBMISSIONS_TAG);
    updateTag(PUBLISHED_TAG);
    return { ok: true, slug: s.published_slug };
  } catch (e) {
    return { ok: false, code: "failed", detail: e instanceof Error ? e.message : undefined };
  }
}

export async function resolveReport(id: string): Promise<ReviewResult> {
  if (!(await enabled())) return { ok: false, code: "devOnly" };
  try {
    await markReportDone(id);
    updateTag(REPORTS_TAG);
    return { ok: true };
  } catch (e) {
    return { ok: false, code: "failed", detail: e instanceof Error ? e.message : undefined };
  }
}
