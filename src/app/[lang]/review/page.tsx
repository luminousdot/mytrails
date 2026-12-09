import { Button, Column, Grid, Heading, Row, SmartLink, Text } from "@once-ui-system/core";
import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { requireSuperadmin } from "../../../lib/auth/session";
import { PageIntro } from "../../../components/organizer/PageIntro";
import { listReports, listSubmissions } from "../../../lib/organizer";
import { ReportDone } from "../../../components/organizer/ReportDone";
import { DashboardTable } from "../../../components/DashboardTable";
import { getRaces } from "../../../lib/races";
import { daysUntil } from "../../../lib/race-utils";
import type { Submission } from "../../../lib/organizer-types";
import { intlLocale, localePath, type Dictionary } from "../../../i18n";
import { pageLang } from "../../../i18n/server";

type Props = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { t } = await pageLang(params);
  return { title: t.review.title };
}

const statusTag: Record<Submission["status"], { tone: "warning" | "success" | "danger"; label: keyof Dictionary["review"] }> = {
  pending: { tone: "warning", label: "pending" },
  approved: { tone: "success", label: "published" },
  rejected: { tone: "danger", label: "rejected" },
};

// The sign-in check reads the request's cookies, so the page renders inside Suspense.
export default function ReviewPage({ params }: Props) {
  return (
    <Suspense fallback={null}>
      <Review params={params} />
    </Suspense>
  );
}

async function Review({ params }: Props) {
  await connection();
  const { lang, t } = await pageLang(params);
  await requireSuperadmin(lang, localePath(lang, "/review"));
  const [all, reports, { races }] = await Promise.all([listSubmissions(), listReports(), getRaces()]);
  const pending = all.filter(s => s.status === "pending");
  const open = reports.filter(r => r.status === "open");
  const upcoming = races.filter(r => daysUntil(r.date_start) >= 0 && daysUntil(r.date_start) < 30);
  const d = t.dashboard;
  const date = (iso: string) => new Intl.DateTimeFormat(intlLocale[lang], { dateStyle: "medium" }).format(new Date(iso));
  const queues = [[d.waiting, pending.length, "#pending"], [d.reports, open.length, "#reports"], [d.month, upcoming.length, "#starts"]] as const;
  const submissionRows = (items: Submission[]) => items.map(s => {
    const name = s.claim?.name || s.race.name;
    const kind = s.kind === "claim" ? t.org.claim : t.org.addRace;
    const status = String(t.review[statusTag[s.status].label]);
    return { id: s.id, search: [name, kind, status, s.id].join(" "), cells: [
      <SmartLink key="name" href={localePath(lang, `/review/${s.id}`)}>{name}</SmartLink>, kind, date(s.submitted_at), status
    ] };
  });
  return <Column gap="32" fillWidth s={{ gap: "24" }}>
    <PageIntro crumbs={[{ label: d.admin }]} title={d.admin} lead={t.review.lead} />
    <Grid columns="3" gap="16" s={{ columns: "1" }}>{queues.map(([label, count, href]) =>
      <Column key={href} background="surface" border radius="l" padding="20" gap="8" s={{ padding: "16" }}>
        <SmartLink href={href}>{label}</SmartLink><Text textVariant="display-strong-xs">{count}</Text>
      </Column>)}</Grid>
    <Row>
      <Button variant="secondary" size="m" href={localePath(lang, "/theme")}>{t.themeLab.title}</Button>
    </Row>
    <Column id="pending" gap="12" fillWidth><Heading as="h2" textVariant="heading-strong-l">{d.waiting}</Heading>
      <DashboardTable cardView title={d.waiting} headers={[t.list.race,d.type,t.list.date,d.status]} rows={submissionRows(pending.sort((a,b) => a.submitted_at.localeCompare(b.submitted_at)))} /></Column>
    <Column id="reports" gap="12" fillWidth><Heading as="h2" textVariant="heading-strong-l">{d.reports}</Heading>
      <DashboardTable cardView title={d.reports} headers={[t.list.race,d.issue,t.list.date,d.status]} rows={reports.map(r => ({
        id:r.id, search:[r.race.name,r.message,r.email,r.status].join(" "), cells:[
          <SmartLink key="race" href={localePath(lang,`/races/${r.race.slug}`)}>{r.race.name}</SmartLink>,
          <Column key="issue" gap="2" style={{ overflowWrap: "anywhere" }}><Text textVariant="body-default-s">{r.message}</Text><Text textVariant="body-default-xs" onBackground="neutral-weak">{r.email}</Text></Column>,date(r.sent_at),r.status === "open" ? <ReportDone key="action" id={r.id}/> : t.review.reportDone]
      }))}/></Column>
    <Column id="starts" gap="12" fillWidth><Heading as="h2" textVariant="heading-strong-l">{d.month}</Heading>
      <DashboardTable cardView title={d.month} headers={[t.list.race,t.list.date]} rows={upcoming.map(r => ({id:r.id,search:r.name,cells:[<SmartLink key="race" href={localePath(lang,`/races/${r.slug}`)}>{r.name}</SmartLink>,date(r.date_start)]}))}/></Column>
    <Column gap="12" fillWidth><Heading as="h2" textVariant="heading-strong-l">{t.review.decided}</Heading><DashboardTable cardView title={t.review.decided} headers={[t.list.race,d.type,t.list.date,d.status]} rows={submissionRows(all.filter(s=>s.status !== "pending"))}/></Column>
  </Column>;
}
