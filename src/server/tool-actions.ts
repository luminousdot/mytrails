"use server";

import { Resend } from "resend";
import { hasLocale } from "../i18n";
import { getSession } from "../lib/auth/session";
import { subscribe } from "../lib/newsletter";
import { recentCount, saveLead } from "../lib/tool-leads";
import { clean, validEmail } from "../lib/tool-inputs";
import { buildReport } from "../lib/tool-report";

export type ReportResult = { ok: true; sent: boolean; email: string } | { ok: false; code: "invalid" | "input" };

const HOURLY_LIMIT = 10;

/**
 * Emails a tool's results. The report is rebuilt from the answers on the
 * server, so the form can't be used to send arbitrary text. A signed-in
 * runner's own address wins over anything typed. The results still show when
 * the email can't go out: `sent` says whether it did.
 */
export async function sendToolReport(raw: { input: unknown; email: string; lang: string; newsletter: boolean; website: string }): Promise<ReportResult> {
  const lang = hasLocale(raw.lang) ? raw.lang : "sr";
  const input = clean(raw.input);
  if (!input) return { ok: false, code: "input" };
  const session = await getSession().catch(() => null);
  const email = (session?.user.email ?? raw.email ?? "").trim().toLowerCase();
  if (!validEmail(email)) return { ok: false, code: "invalid" };
  // A field people never see; a bot that fills it gets a quiet success and no email.
  if (raw.website) return { ok: true, sent: false, email };

  let sent = false;
  try {
    if ((await recentCount(email)) < HOURLY_LIMIT) {
      const { subject, text } = await buildReport(input, lang);
      const key = process.env.RESEND_API_KEY;
      if (key) {
        const { error } = await new Resend(key).emails.send({
          from: process.env.MAIL_FROM ?? "mytrail.run <onboarding@resend.dev>",
          to: email,
          subject,
          text,
        });
        sent = !error;
      } else if (process.env.NODE_ENV !== "production") {
        console.info(`[tools] report for ${email}:\n${subject}\n\n${text}`);
        sent = true;
      }
    }
    await saveLead({ email, tool: input.tool, lang, signed_in: !!session });
    if (raw.newsletter) await subscribe(email, lang);
  } catch (error) {
    console.error("[tools] report failed", error);
  }
  return { ok: true, sent, email };
}
