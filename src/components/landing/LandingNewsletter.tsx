"use client";

import {
  Button,
  Column,
  Feedback,
  Heading,
  Input,
  Logo,
  Row,
  Text,
} from "@once-ui-system/core";
import { useState } from "react";
import { useI18n } from "../../i18n/I18nProvider";
import { joinNewsletter } from "../../server/newsletter-actions";

/** The Once UI "Newsletter 2" block, wired to a server action that keeps the sign-up. */
export function LandingNewsletter() {
  const { lang, t } = useI18n();
  const l = t.landing;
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
    <Row
      fillWidth
      fitHeight
      borderTop="neutral-medium"
      borderBottom="neutral-medium"
    >
      <Row borderRight="neutral-medium" flex={1} s={{ hide: true }} />
      <Column maxWidth="s" minWidth="0" flex={3} horizontal="center">
        <form onSubmit={submit} noValidate style={{ width: "100%" }}>
          <Column padding="32" fillWidth horizontal="center" gap="12">
            <Logo
              size="l"
              icon={{
                light: "/brand/mark-compact-light.svg",
                dark: "/brand/mark-compact-dark.svg",
              }}
            />
            <Heading
              as="h2"
              marginTop="12"
              align="center"
              textVariant="heading-strong-l"
            >
              {l.newsTitle}
            </Heading>
            <Text
              textVariant="body-default-m"
              align="center"
              wrap="balance"
              marginBottom="20"
              onBackground="neutral-medium"
            >
              {l.newsLead}
            </Text>
            {state === "done" ? (
              <Feedback tone="success" description={l.newsDone} />
            ) : (
              <>
                <Row maxWidth="20rem">
                  <Input
                    className="interactive-field"
                    focusRing
                    label={l.newsLabel}
                    placeholder={l.newsPlaceholder}
                    id="newsletter-email"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onValueChange={setEmail}
                    error={state === "invalid"}
                    errorMessage={
                      state === "invalid" ? l.newsInvalid : undefined
                    }
                  />
                </Row>
                {/* Never shown: only bots fill it in. */}
                <input
                  type="text"
                  name="website"
                  tabIndex={-1}
                  autoComplete="off"
                  aria-hidden
                  value={website}
                  onChange={(e) => setWebsite(e.target.value)}
                  style={{
                    position: "absolute",
                    left: "-9999px",
                    width: 1,
                    height: 1,
                    opacity: 0,
                  }}
                />
                <Button type="submit" arrowIcon loading={state === "sending"}>
                  {l.newsButton}
                </Button>
                {state === "broken" && (
                  <Feedback tone="danger" description={l.newsError} />
                )}
                <Text
                  textVariant="body-default-xs"
                  align="center"
                  onBackground="neutral-weak"
                  wrap="balance"
                >
                  {l.newsNote}
                </Text>
              </>
            )}
          </Column>
        </form>
      </Column>
      <Row borderLeft="neutral-medium" flex={1} s={{ hide: true }} />
    </Row>
  );
}
