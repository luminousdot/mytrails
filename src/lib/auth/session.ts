import "server-only";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { localePath, type Locale } from "../../i18n";
import { getAuth } from "./server";
import { isSuperadminEmail } from "./roles";

/** The signed-in user, or null. Reads the request's cookies, so call it inside a Suspense boundary. */
export async function getSession() {
  // Read the request first, so nothing time-dependent in setup runs during prerender.
  const h = await headers();
  const auth = await getAuth();
  return auth.api.getSession({ headers: h });
}

export async function isSuperadmin(): Promise<boolean> {
  const session = await getSession();
  return !!session && (session.user.role === "superadmin" || isSuperadminEmail(session.user.email));
}

/** For superadmin-only pages: anyone else goes to the sign-in, and comes back after. */
export async function requireSuperadmin(lang: Locale, back: string): Promise<void> {
  if (!(await isSuperadmin())) redirect(`${localePath(lang, "/login")}?next=${encodeURIComponent(back)}`);
}
