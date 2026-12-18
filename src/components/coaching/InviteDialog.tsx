"use client";

import { Button, Column, Dialog, Feedback, Row, Text } from "@once-ui-system/core";
import { useState } from "react";
import { localePath } from "../../i18n";
import { useI18n } from "../../i18n/I18nProvider";
import { cancelInvite, createInvite } from "./api";

type State =
  | { kind: "idle" | "making" }
  | { kind: "made"; id: string; link: string; copied: boolean; cancelling?: boolean }
  | { kind: "cancelled" };

/** Makes an invite link, shows it once, and can cancel it while nobody has used it. */
export function InviteDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { lang, t } = useI18n();
  const i = t.coaching.invite;
  const [state, setState] = useState<State>({ kind: "idle" });
  const [error, setError] = useState<string | null>(null);

  async function make() {
    setError(null);
    setState({ kind: "making" });
    const r = await createInvite();
    if (r.status !== 200 || !r.data.token || !r.data.id) {
      setState({ kind: "idle" });
      return setError(i.failed);
    }
    const link = `${window.location.origin}${localePath(lang, `/coach/invite/${r.data.token}`)}`;
    setState({ kind: "made", id: r.data.id, link, copied: false });
  }

  async function copy() {
    if (state.kind !== "made") return;
    await navigator.clipboard?.writeText(state.link).catch(() => {});
    setState({ ...state, copied: true });
  }

  async function cancel() {
    if (state.kind !== "made") return;
    setError(null);
    setState({ ...state, cancelling: true });
    const r = await cancelInvite(state.id);
    if (r.status === 200 || r.status === 404) return setState({ kind: "cancelled" });
    setState({ ...state, cancelling: false });
    setError(i.cancelFailed);
  }

  const close = () => {
    setState({ kind: "idle" });
    setError(null);
    onClose();
  };

  return (
    <Dialog open={open} onClose={close} title={i.title} closeLabel={i.close}>
      <Column fillWidth gap="16">
        <Text textVariant="body-default-m" onBackground="neutral-medium" wrap="pretty">{i.text}</Text>
        {error && <Feedback tone="danger" description={error} />}
        {state.kind === "made" && (
          <Column fillWidth gap="12">
            <Row fillWidth padding="16" radius="l" background="neutral-alpha-weak">
              <Text textVariant="label-strong-m" aria-label={i.label} style={{ overflowWrap: "anywhere" }}>{state.link}</Text>
            </Row>
            <Row gap="8" wrap>
              <Button prefixIcon={state.copied ? "check" : "copy"} onClick={copy}>{state.copied ? i.copied : i.copy}</Button>
              <Button variant="secondary" loading={state.cancelling} disabled={state.cancelling} onClick={cancel}>{i.cancel}</Button>
            </Row>
          </Column>
        )}
        {state.kind === "cancelled" && <Feedback tone="success" description={i.cancelled} />}
        {(state.kind === "idle" || state.kind === "making" || state.kind === "cancelled") && (
          <Row>
            <Button loading={state.kind === "making"} disabled={state.kind === "making"} onClick={make}>
              {state.kind === "making" ? i.making : i.make}
            </Button>
          </Row>
        )}
      </Column>
    </Dialog>
  );
}
