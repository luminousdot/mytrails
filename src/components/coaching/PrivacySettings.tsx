"use client";

import { Button, Column, Dialog, Feedback, Heading, Row, Switch, Text } from "@once-ui-system/core";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { fill, localePath } from "../../i18n";
import type { Me } from "../../lib/coaching/people";
import { deleteMe, endMyCoaching, setAi } from "./api";
import { dayText } from "./boardKit";
import { CoachSees } from "./Join";
import { useWords } from "./useWords";

type Asking = { what: "end" | "delete"; state: "ask" | "busy" | "failed" } | null;

/** Who sees the runner's training, the assistant consent, ending coaching, and taking or deleting the data. */
export function PrivacySettings({ coach }: { coach: Me["coach"] }) {
  const { lang, c } = useWords();
  const s = c.runner.settings;
  const router = useRouter();
  const [ai, setAiState] = useState(coach?.aiConsentedAt ?? null);
  const [aiBusy, setAiBusy] = useState(false);
  const [aiFailed, setAiFailed] = useState(false);
  const [asking, setAsking] = useState<Asking>(null);
  const date = (iso: string) => dayText(iso.slice(0, 10), lang, { day: "numeric", month: "long", year: "numeric" });

  async function toggleAi(on: boolean) {
    setAiBusy(true);
    setAiFailed(false);
    const r = await setAi(on);
    setAiBusy(false);
    if (r.status === 200) setAiState(on ? new Date().toISOString() : null);
    else setAiFailed(true);
  }

  async function confirm() {
    if (!asking) return;
    setAsking({ ...asking, state: "busy" });
    if (asking.what === "end") {
      const r = await endMyCoaching();
      if (r.status !== 200 && r.status !== 404) return setAsking({ what: "end", state: "failed" });
      setAsking(null);
      return router.refresh();
    }
    const r = await deleteMe();
    if (r.status !== 200) return setAsking({ what: "delete", state: "failed" });
    // Nothing of coaching is left: the page explaining the pilot.
    router.push(localePath(lang, "/coach"));
    router.refresh();
  }

  const section = { fillWidth: true, gap: "16", background: "surface", radius: "l", padding: "24", s: { padding: "16" } } as const;
  return (
    <>
      <Heading as="h1" textVariant="heading-strong-l">{s.privacyTitle}</Heading>

      <Column as="section" aria-labelledby="coach" {...section}>
        <Heading as="h2" id="coach" textVariant="heading-strong-m">{coach ? `${s.coach}: ${coach.name}` : s.coach}</Heading>
        {coach ? (
          <>
            <Text textVariant="body-default-m" onBackground="neutral-medium">
              {fill(s.since, { date: date(coach.since) })} · {fill(s.consented, { date: date(coach.consentedAt) })}
            </Text>
            <CoachSees coach={coach.name} heading={false} sees={s.sees} />
            <Row><Button variant="secondary" onClick={() => setAsking({ what: "end", state: "ask" })}>{s.end}</Button></Row>
          </>
        ) : <Text textVariant="body-default-m" onBackground="neutral-medium">{s.noCoach}</Text>}
      </Column>

      {coach && (
        <Column as="section" aria-labelledby="ai" {...section}>
          <Heading as="h2" id="ai" textVariant="heading-strong-m">{s.aiTitle}</Heading>
          <Switch id="ai-consent" checked={!!ai} loading={aiBusy} disabled={aiBusy} onCheckedChange={toggleAi}
            label={fill(s.aiOn, { coach: coach.name })} description={ai ? fill(s.aiSince, { date: date(ai) }) : s.aiOff} />
          <div aria-live="polite">{aiFailed && <Feedback tone="danger" description={s.aiFailed} />}</div>
        </Column>
      )}

      <Column as="section" aria-labelledby="data" {...section}>
        <Heading as="h2" id="data" textVariant="heading-strong-m">{s.download}</Heading>
        <Text textVariant="body-default-m" onBackground="neutral-medium" wrap="pretty">{s.downloadText}</Text>
        <Row><Button variant="secondary" prefixIcon="download" href="/api/coaching/me/export">{s.download}</Button></Row>
      </Column>

      <Column as="section" aria-labelledby="delete" {...section}>
        <Heading as="h2" id="delete" textVariant="heading-strong-m">{s.delete}</Heading>
        <Text textVariant="body-default-m" onBackground="neutral-medium" wrap="pretty">{s.deleteText}</Text>
        <Row><Button variant="secondary" onClick={() => setAsking({ what: "delete", state: "ask" })}>{s.delete}</Button></Row>
      </Column>

      <Dialog open={!!asking} onClose={() => setAsking(null)} closeLabel={s.close}
        title={asking?.what === "end" ? fill(s.endTitle, { coach: coach?.name ?? "" }) : s.deleteTitle}
        footer={<Row gap="8" horizontal="end" fillWidth>
          <Button variant="secondary" onClick={() => setAsking(null)}>{s.keep}</Button>
          <Button loading={asking?.state === "busy"} disabled={asking?.state === "busy"} onClick={confirm}>
            {asking?.what === "end" ? s.endConfirm : s.deleteConfirm}
          </Button>
        </Row>}>
        <Column gap="12">
          <Text textVariant="body-default-m" wrap="pretty">{asking?.what === "end" ? fill(s.endText, { coach: coach?.name ?? "" }) : s.deleteAsk}</Text>
          {asking?.state === "failed" && <Feedback tone="danger" description={asking.what === "end" ? s.endFailed : s.deleteFailed} />}
        </Column>
      </Dialog>
    </>
  );
}
