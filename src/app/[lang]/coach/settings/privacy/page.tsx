import { connection } from "next/server";
import { Suspense } from "react";
import { PrivacySettings } from "../../../../../components/coaching/PrivacySettings";
import { getAccess } from "../../../../../lib/coaching/access";
import { getMe } from "../../../../../lib/coaching/people";

/** Settings: Privacy. The layout has already checked that this is a runner. */
export default function PrivacyPage() {
  return <Suspense fallback={null}><Privacy /></Suspense>;
}

async function Privacy() {
  await connection();
  const access = await getAccess();
  const me = access.kind === "in" ? await getMe(access.db, access.userId) : null;
  if (!me) return null;
  return <PrivacySettings coach={me.coach} />;
}
