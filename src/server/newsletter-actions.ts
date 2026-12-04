"use server";

import { hasLocale } from "../i18n";
import { subscribe } from "../lib/newsletter";

export type NewsletterResult = { ok: true } | { ok: false; code: "invalid" | "broken" };

/** Signs an address up for the monthly email. Checked again here; the browser is not trusted. */
export async function joinNewsletter(input: { email: string; lang: string; website: string }): Promise<NewsletterResult> {
  // "website" is a field people never see; a bot that fills it gets a quiet success.
  if (input.website) return { ok: true };
  const email = input.email.trim().toLowerCase();
  if (email.length > 254 || !/^\S+@\S+\.\S+$/.test(email)) return { ok: false, code: "invalid" };
  try {
    await subscribe(email, hasLocale(input.lang) ? input.lang : "sr");
    return { ok: true };
  } catch {
    return { ok: false, code: "broken" };
  }
}
