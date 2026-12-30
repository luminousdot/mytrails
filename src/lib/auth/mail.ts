import "server-only";

import { Resend } from "resend";
import { en } from "../../i18n/en";
import { sr } from "../../i18n/sr";
import { fill } from "../../i18n";

/**
 * Sends the 6-digit sign-in code. The sign-in doesn't know the reader's language, so the
 * mail carries Serbian, then English.
 */
export const sendSignInCode = (email: string, code: string) =>
  deliver(email, "sign-in code", fill(sr.auth.mailSubject, { code }), [fill(sr.auth.mailBody, { code }), fill(en.auth.mailBody, { code })]);

/** Says that a coach or a runner wrote, never what. In both languages, as above. */
export const sendNewMessageNote = (email: string, name: string, url: string) =>
  deliver(email, "new message", fill(sr.coaching.messages.mailSubject, { name }),
    [fill(sr.coaching.messages.mailBody, { name, url }), fill(en.coaching.messages.mailBody, { name, url })]);

/**
 * Through Resend (RESEND_API_KEY, from the Vercel Marketplace). Without a key, development
 * prints the mail to the server log and production refuses rather than pretend it went out.
 */
async function deliver(to: string, what: string, subject: string, body: string[]): Promise<void> {
  const text = body.join("\n\n");
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    if (process.env.NODE_ENV !== "production") {
      console.info(`[mail] ${what} for ${to}: ${text}`);
      return;
    }
    throw new Error(`No email sender configured for: ${what}`);
  }
  const { error } = await new Resend(key).emails.send({
    // A verified sending domain in Resend, e.g. "mytrail.run <prijava@getmytrail.run>".
    from: process.env.MAIL_FROM ?? "mytrail.run <onboarding@resend.dev>",
    to,
    subject,
    text,
  });
  if (error) throw new Error(`Resend refused the ${what}: ${error.name}`);
}
