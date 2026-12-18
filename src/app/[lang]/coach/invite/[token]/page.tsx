import { Column, Feedback } from "@once-ui-system/core";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { Join, JoinEnded, JoinSignIn } from "../../../../../components/coaching/Join";
import { localePath } from "../../../../../i18n";
import { pageLang } from "../../../../../i18n/server";
import { coachingDb, coachingEnabled, getAccess, realEmail } from "../../../../../lib/coaching/access";
import { getMe, hashToken, viewInvite } from "../../../../../lib/coaching/people";

type Props = { params: Promise<{ lang: string; token: string }> };

// The address carries the token, so this page never tells other sites where a visitor came from.
export const metadata: Metadata = { robots: { index: false, follow: false }, referrer: "no-referrer" };

export default async function InvitePage({ params }: Props) {
  if (!coachingEnabled()) notFound();
  return (
    <main id="main" style={{ display: "flex", justifyContent: "center", padding: "40px 16px 80px" }}>
      <Suspense fallback={null}><Invite params={params} /></Suspense>
    </main>
  );
}

/** Names the coach and what they'll see, before sign-in too. Looking never uses the link up. */
async function Invite({ params }: { params: Props["params"] }) {
  await connection();
  const { lang, t } = await pageLang(params);
  const { token } = await params;
  const db = coachingDb();
  if (!db) notFound();
  const access = await getAccess();
  const userId = access.kind === "in" ? access.userId : null;
  const view = token.length <= 100 ? await viewInvite(db, hashToken(token), userId) : ({ kind: "gone" } as const);
  if (view.kind === "mine") redirect(localePath(lang, "/coach/training"));
  if (view.kind === "gone") return <JoinEnded kind="gone" />;
  const here = localePath(lang, `/coach/invite/${token}`);
  if (view.kind === "own")
    return (
      <Column fillWidth gap="32" horizontal="center">
        <Column fillWidth style={{ maxWidth: 440 }}>
          <Feedback tone="info" title={t.coaching.join.own.title} description={t.coaching.join.own.text} />
        </Column>
        <JoinSignIn coach={view.coachName} next={here} strava={false} />
      </Column>
    );
  if (access.kind !== "in") return <JoinSignIn coach={view.coachName} next={here} strava={false} />;
  if (!realEmail(access.email)) return <JoinSignIn coach={view.coachName} next={here} strava />;
  const me = access.athlete ? await getMe(db, access.userId) : null;
  return <Join token={token} coach={view.coachName} saved={me?.profile} />;
}
