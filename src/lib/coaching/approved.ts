// People approved as coaches before they have an account.

import type { Db } from "./library";

/** The name approved for an address in COACH_EMAILS ("someone@example.com=Name, …"), or null. */
export function approvedCoachName(email: string, list = process.env.COACH_EMAILS ?? ""): string | null {
  const wanted = email.trim().toLowerCase();
  for (const entry of list.split(",")) {
    const at = entry.indexOf("=");
    if (at < 1) continue;
    const name = entry.slice(at + 1).trim();
    if (name && entry.slice(0, at).trim().toLowerCase() === wanted) return name;
  }
  return null;
}

/** Makes someone a coach unless they already were one, so a role that was taken away stays away. */
export async function addApprovedCoach(db: Db, userId: string, name: string): Promise<boolean> {
  const { rows } = await db.query(
    "insert into coaching_coaches (user_id, name) values ($1, $2) on conflict (user_id) do nothing returning 1",
    [userId, name],
  );
  return rows.length > 0;
}
