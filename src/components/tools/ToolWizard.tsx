"use client";

import {
  Button,
  Checkbox,
  Column,
  Feedback,
  Heading,
  Input,
  Line,
  ProgressBar,
  Row,
  Text,
  VisuallyHidden,
} from "@once-ui-system/core";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { fill, localePath } from "../../i18n";
import { useI18n } from "../../i18n/I18nProvider";
import { authClient } from "../../lib/auth/client";
import { validEmail, type ToolInput } from "../../lib/tool-inputs";
import { sendToolReport } from "../../server/tool-actions";

export type WizardStep = {
  title: string;
  hint?: string;
  content: ReactNode;
  /** False keeps Continue disabled, such as while a pace can't be read. */
  ready?: boolean;
};

export type WizardPosition = { step: number; done: boolean; sentTo: string; sent: boolean | null };
export const WIZARD_START: WizardPosition = { step: 0, done: false, sentTo: "", sent: null };

/**
 * One question per step, with a progress bar and Back / Continue, after the
 * Once UI handbook's onboarding pattern (Once UI ships no stepper of its own).
 * Signed-in runners already gave us their email, so their last question
 * leads straight to the results (with an "email me a copy" button there).
 * Everyone else gets a last step that asks for an email or a sign-in.
 */
export function ToolWizard({
  id,
  steps,
  input,
  results,
  position,
  setPosition,
  onRestart,
}: {
  id: string;
  steps: WizardStep[];
  /** The answers, for the emailed report. */
  input: ToolInput;
  results: ReactNode;
  position: WizardPosition;
  setPosition: (p: Partial<WizardPosition>) => void;
  onRestart: () => void;
}) {
  const { lang, t } = useI18n();
  const w = t.tools.wizard;
  const pathname = usePathname();
  const { data: session } = authClient.useSession();
  const [email, setEmail] = useState("");
  const [touched, setTouched] = useState(false);
  const [newsletter, setNewsletter] = useState(false);
  const [website, setWebsite] = useState("");
  const [busy, setBusy] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);

  const signedEmail = session?.user.email;
  const total = signedEmail ? steps.length : steps.length + 1;
  const step = Math.min(position.step, total - 1);
  const finishing = step === steps.length;
  const current = steps[step];
  const lastQuestion = Boolean(signedEmail) && step === steps.length - 1;

  // Back from sign-in on the email step: they're signed in now, so show the results.
  const backFromSignIn = Boolean(signedEmail) && !position.done && position.step >= steps.length;
  useEffect(() => {
    if (backFromSignIn) setPosition({ done: true, sent: null, sentTo: "" });
  }, [backFromSignIn, setPosition]);
  const emailError = !signedEmail && touched && !validEmail(email.trim()) ? w.badEmail : undefined;

  const go = (n: number) => {
    setPosition({ step: n });
    requestAnimationFrame(() => headingRef.current?.focus());
  };

  async function submit() {
    setTouched(true);
    if (!signedEmail && !validEmail(email.trim())) return;
    setBusy(true);
    const res = await sendToolReport({ input, email: email.trim(), lang, newsletter, website }).catch(() => null);
    setBusy(false);
    if (res && !res.ok && res.code === "invalid") return;
    setPosition({ done: true, sentTo: res?.ok ? res.email : "", sent: res?.ok ? res.sent : false });
  }

  if (position.done) {
    return (
      <Column gap="24" fillWidth>
        {position.sent ? (
          <Feedback tone="success" description={fill(w.sent, { email: position.sentTo })} />
        ) : position.sent === false ? (
          <Feedback tone="warning" description={w.notSent} />
        ) : null}
        {results}
        <Row gap="8" wrap>
          {signedEmail && !position.sent && (
            <Button variant="primary" prefixIcon="mail" loading={busy} onClick={submit}>{busy ? w.sending : w.emailCopy}</Button>
          )}
          <Button variant="secondary" prefixIcon="edit" onClick={() => setPosition({ done: false, step: 0 })}>{w.edit}</Button>
          <Button variant="tertiary" prefixIcon="refresh" onClick={onRestart}>{w.restart}</Button>
        </Row>
      </Column>
    );
  }

  return (
    <Column background="surface" radius="l" padding="32" gap="24" fillWidth s={{ padding: "20" }}>
      <Column gap="8">
        <Text textVariant="label-default-s" onBackground="neutral-medium" aria-live="polite">
          {fill(w.stepOf, { n: step + 1, total })}
        </Text>
        <ProgressBar aria-label={w.progress} value={step + 1} max={total} size="s" showLabel={false} />
      </Column>

      <Column gap="8">
        <Heading as="h2" textVariant="heading-strong-xl" ref={headingRef} tabIndex={-1} style={{ outline: "none" }}>
          {finishing ? w.finishTitle : current.title}
        </Heading>
        {(finishing ? w.finishHint : current.hint) && (
          <Text textVariant="body-default-m" onBackground="neutral-medium" wrap="pretty">{finishing ? w.finishHint : current.hint}</Text>
        )}
      </Column>

      {!finishing && <Column gap="20" key={step}>{current.content}</Column>}

      {finishing && (
        <Column gap="16" maxWidth="32rem">
          {!signedEmail && (
            <>
              <Input
                id={`${id}-email`}
                className="interactive-field"
                focusRing
                type="email"
                autoComplete="email"
                label={w.email}
                value={email}
                onValueChange={setEmail}
                onBlur={() => setTouched(true)}
                error={Boolean(emailError)}
                errorMessage={emailError}
              />
              <VisuallyHidden>
                <input tabIndex={-1} autoComplete="off" name="website" value={website} onChange={(e) => setWebsite(e.target.value)} aria-hidden />
              </VisuallyHidden>
              <Checkbox id={`${id}-news`} label={w.newsletter} checked={newsletter} onCheckedChange={setNewsletter} />
            </>
          )}
          <Row>
            <Button size="l" suffixIcon="arrowRight" loading={busy} onClick={submit}>
              {busy ? w.sending : w.send}
            </Button>
          </Row>
          {!signedEmail && (
            <Column gap="12">
              <Row gap="12" vertical="center">
                <Line flex={1} />
                <Text textVariant="label-default-s" onBackground="neutral-weak">{w.or}</Text>
                <Line flex={1} />
              </Row>
              <Row gap="12" vertical="center" wrap>
                <Button variant="secondary" prefixIcon="person" href={`${localePath(lang, "/login")}?next=${encodeURIComponent(pathname)}`}>{w.signIn}</Button>
                <Text textVariant="body-default-s" onBackground="neutral-weak" wrap="pretty">{w.signInHint}</Text>
              </Row>
              <Row>
                <Button variant="tertiary" size="s" onClick={() => setPosition({ done: true, sent: null, sentTo: "" })}>{w.skip}</Button>
              </Row>
            </Column>
          )}
        </Column>
      )}

      <Row horizontal="between" gap="8" paddingTop="8">
        <Button variant="tertiary" prefixIcon="chevronLeft" disabled={step === 0} onClick={() => go(step - 1)}>{w.back}</Button>
        {!finishing && (lastQuestion ? (
          <Button suffixIcon="arrowRight" disabled={current.ready === false} onClick={() => setPosition({ done: true, sent: null, sentTo: "" })}>{w.sendSigned}</Button>
        ) : (
          <Button suffixIcon="chevronRight" disabled={current.ready === false} onClick={() => go(step + 1)}>{w.next}</Button>
        ))}
      </Row>
    </Column>
  );
}
