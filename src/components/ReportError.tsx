"use client";

import { Button, IconButton, Column, Dialog, Feedback, Input, Row, Textarea, useToast } from "@once-ui-system/core";
import { useState } from "react";
import { fill } from "../i18n";
import { useI18n } from "../i18n/I18nProvider";
import { reportError } from "../server/report-actions";

/** "Something wrong here?" on a race page: the note goes to the review queue. */
export function ReportError({ slug, raceName, iconOnly = false }: { slug: string; raceName: string; iconOnly?: boolean }) {
  const { t } = useI18n();
  const r = t.report;
  const { addToast } = useToast();
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [email, setEmail] = useState("");
  const [website, setWebsite] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function close() {
    setOpen(false);
    setError(null);
  }

  async function send() {
    setBusy(true);
    setError(null);
    const result = await reportError({ slug, message, email, website }).catch(() => ({ ok: false as const, code: "broken" as const }));
    setBusy(false);
    if (!result.ok) {
      setError(r[result.code]);
      return;
    }
    setMessage("");
    setEmail("");
    close();
    addToast({ tone: "success", message: r.thanks });
  }

  return (
    <>
      {iconOnly ? (
        <IconButton variant="tertiary" size="s" icon="flag" aria-label={r.button} tooltip={r.button} onClick={() => setOpen(true)} />
      ) : (
        <Button variant="tertiary" size="s" prefixIcon="flag" onClick={() => setOpen(true)}>
          {r.button}
        </Button>
      )}
      <Dialog
        open={open}
        onClose={close}
        title={r.title}
        description={fill(r.lead, { name: raceName })}
        footer={
          <Row gap="8" fillWidth horizontal="end">
            <Button variant="tertiary" onClick={close} disabled={busy}>
              {r.cancel}
            </Button>
            <Button onClick={send} loading={busy} disabled={busy}>
              {r.send}
            </Button>
          </Row>
        }
      >
        <Column gap="16" fillWidth>
          {error && <Feedback tone="danger" title={error} />}
          <Textarea
            id="report-message"
            label={r.message}
            description={r.messageHelp}
            lines={4}
            value={message}
            onValueChange={setMessage}
          />
          <Input id="report-email" type="email" label={r.email} description={r.emailHelp} value={email} onValueChange={setEmail} />
          {/* Never shown: only bots fill it in. */}
          <input
            type="text"
            name="website"
            tabIndex={-1}
            autoComplete="off"
            aria-hidden
            value={website}
            onChange={(e) => setWebsite(e.target.value)}
            style={{ position: "absolute", left: "-9999px", width: 1, height: 1, opacity: 0 }}
          />
        </Column>
      </Dialog>
    </>
  );
}
