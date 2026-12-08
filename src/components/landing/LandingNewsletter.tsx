"use client";

import {
  Background,
  Button,
  Column,
  Feedback,
  Heading,
  Input,
  Row,
  Text,
} from "@once-ui-system/core";
import { useId, useState } from "react";
import { useI18n } from "../../i18n/I18nProvider";
import { joinNewsletter } from "../../server/newsletter-actions";

/** Newsletter signup section for the home and about pages. */
export function LandingNewsletter() {
  const { lang, t } = useI18n();
  const l = t.landing;
  const headingId = useId();
  const [email, setEmail] = useState("");
  const [website, setWebsite] = useState("");
  const [state, setState] = useState<
    "idle" | "sending" | "done" | "invalid" | "broken"
  >("idle");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setState("sending");
    const result = await joinNewsletter({ email, lang, website }).catch(() => ({
      ok: false as const,
      code: "broken" as const,
    }));
    setState(result.ok ? "done" : result.code);
  };

  return (
    <Column as="section" aria-labelledby={headingId} fillWidth paddingX="24" paddingY="32" horizontal="center" s={{ paddingX: "16", paddingY: "24" }}>
      <Column maxWidth="l" radius="xl" background="surface" overflow="hidden">
        <Background position="absolute" top="0" left="0" fill pointerEvents="none"
          gradient={{ display: true, x: "15%", y: "100%", width: "70%", height: "100%", colorStart: "brand-alpha-medium", colorEnd: "static-transparent" }} />
        <Row gap="40" paddingX="48" paddingY="56" vertical="center" m={{ direction: "column", gap: "24" }} s={{ paddingX: "20", paddingY: "32" }}>
          <Column flex={1} minWidth="0" gap="12">
            <Heading id={headingId} as="h2" textVariant="display-strong-xs" wrap="balance">{l.newsTitle}</Heading>
            <Text textVariant="body-default-m" onBackground="neutral-medium" wrap="pretty">{l.newsLead}</Text>
          </Column>
          <Column flex={1} fillWidth minWidth="0" maxWidth="31rem" m={{ maxWidth: "100%" }}>
            <form onSubmit={submit} noValidate>
              <Column fillWidth gap="12">
                {state === "done" ? (
                  <Feedback tone="success" description={l.newsDone} />
                ) : (
                  <>
                    <Row gap="8" vertical="start" s={{ direction: "column" }}>
                      <Column minWidth="0" flex={1} fillWidth>
                        <Input
                          className="interactive-field"
                          focusRing
                          label={l.newsLabel}
                          placeholder={l.newsPlaceholder}
                          id="newsletter-email"
                          type="email"
                          autoComplete="email"
                          size="m"
                          required
                          value={email}
                          onValueChange={setEmail}
                          error={state === "invalid"}
                          errorMessage={state === "invalid" ? l.newsInvalid : undefined}
                        />
                      </Column>
                      <Button type="submit" variant="primary" size="xl" className="newsletter-submit" style={{ flexShrink: 0, whiteSpace: "nowrap" }} loading={state === "sending"}>{l.newsButton}</Button>
                    </Row>
                    {/* Honeypot for automated submissions. */}
                    <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden
                      value={website} onChange={(e) => setWebsite(e.target.value)}
                      style={{ position: "absolute", left: "-9999px", width: 1, height: 1, opacity: 0 }} />
                    {state === "broken" && <Feedback tone="danger" description={l.newsError} />}
                    <Text textVariant="body-default-xs" onBackground="neutral-weak" wrap="pretty">{l.newsNote}</Text>
                  </>
                )}
              </Column>
            </form>
          </Column>
        </Row>
      </Column>
    </Column>
  );
}
