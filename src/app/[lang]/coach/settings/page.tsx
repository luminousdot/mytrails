import { connection } from "next/server";
import { Suspense } from "react";
import { AccountSettings } from "../../../../components/coaching/AccountSettings";
import { getAccess } from "../../../../lib/coaching/access";
import { getMe } from "../../../../lib/coaching/people";
import { withListedDates } from "../../../../lib/coaching/listed";

/** Settings: Account. The layout has already checked that this is a runner. */
export default function AccountPage() {
  return <Suspense fallback={null}><Account /></Suspense>;
}

async function Account() {
  await connection();
  const access = await getAccess();
  const me = access.kind === "in" ? await getMe(access.db, access.userId) : null;
  if (!me) return null;
  return <AccountSettings profile={me.profile} races={await withListedDates(me.races)} />;
}
