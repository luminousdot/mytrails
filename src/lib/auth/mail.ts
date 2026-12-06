import "server-only";

import { Resend } from "resend";
import { en } from "../../i18n/en";
import { sr } from "../../i18n/sr";
import { fill } from "../../i18n";

/**
 * Sends the 6-digit sign-in code through Resend (RESEND_API_KEY, from the
 * Vercel Marketplace). Without a key, development prints it to the server log
 * and production refuses rather than pretend a mail went out. The sign-in
 * doesn't know the reader's language, so the mail carries Serbian, then English.
 */
export async function sendSignInCode(email: string, code: string): Promise<void> {
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    if (process.env.NODE_ENV !== "production") {
      console.info(`[auth] sign-in code for ${email}: ${code}`);
      return;
    }
    throw new Error("No email sender configured for sign-in codes");
  }
  const { error } = await new Resend(key).emails.send({
    // A verified sending domain in Resend, e.g. "mytrail.run <prijava@getmytrail.run>".
    from: process.env.MAIL_FROM ?? "mytrail.run <onboarding@resend.dev>",
    to: email,
    subject: fill(sr.auth.mailSubject, { code }),
    text: [fill(sr.auth.mailBody, { code }), fill(en.auth.mailBody, { code })].join("\n\n"),
  });
  if (error) throw new Error(`Resend refused the sign-in code: ${error.name}`);
}
