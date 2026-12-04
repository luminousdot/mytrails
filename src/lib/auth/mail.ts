import "server-only";

/**
 * Sends the 6-digit sign-in code. In development it is printed to the server
 * log. Production has no sender yet (Resend or SMTP, Vlada's choice), so it
 * refuses rather than pretend a mail went out.
 */
export async function sendSignInCode(email: string, code: string): Promise<void> {
  if (process.env.NODE_ENV !== "production") {
    console.info(`[auth] sign-in code for ${email}: ${code}`);
    return;
  }
  throw new Error("No email sender configured for sign-in codes");
}
