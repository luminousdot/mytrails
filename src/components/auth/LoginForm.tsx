"use client";

import {
  Background,
  Button,
  Column,
  Feedback,
  Heading,
  Input,
  Line,
  Media,
  Logo,
  OTPInput,
  Row,
  SmartLink,
  Text,
} from "@once-ui-system/core";
import Image from "next/image";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { fill, localePath } from "../../i18n";
import { useI18n } from "../../i18n/I18nProvider";
import { authClient } from "../../lib/auth/client";

const photos = [
  { src: "https://images.unsplash.com/photo-1699959381686-2bb76f9a64c7?auto=format&fit=crop&w=1000&q=80", author: "Lucas Canino", url: "https://unsplash.com/photos/MFCzJQoFXzc" },
  { src: "https://images.unsplash.com/photo-1778444329450-81a0098887b2?auto=format&fit=crop&w=1000&q=80", author: "Alban ROZES", url: "https://unsplash.com/photos/KTWYIgXmYPg" },
];

function LoginCover() {
  const { t } = useI18n();
  const [index, setIndex] = useState(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(() => setIndex((current) => (current + 1) % photos.length), 10000);
    return () => window.clearInterval(timer);
  }, []);
  const photo = photos[index];
  return (
    <Column flex={1} minWidth="0" overflow="hidden" background="neutral-strong" m={{ hide: true }}>
      <Media position="absolute" fill src={photo.src} alt="" unoptimized />
      <Column marginTop="auto" padding="24" gap="12" zIndex={1} style={{ background: "linear-gradient(transparent, #000c)", color: "#fff" }}>
        <Heading as="h2" textVariant="heading-strong-l">{t.raceBlocks.runnerCta}</Heading>
        <SmartLink href={photo.url} style={{ color: "inherit" }}>{t.raceBlocks.photo} · {photo.author}</SmartLink>
      </Column>
    </Column>
  );
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type Step = "email" | "code" | "done";

/**
 * Sign in with an email code (Once UI's Login5 block, in our styling): email,
 * then a 6-digit code. The passkey button waits for real accounts.
 */
export function LoginForm({ dev, strava, google }: { dev: boolean; strava: boolean; google: boolean }) {
  const { t, lang } = useI18n();
  const a = t.auth;
  const router = useRouter();
  const params = useSearchParams();
  // Only our own paths, so a crafted link can't send people elsewhere after sign-in.
  const nextParam = params.get("next");
  const next = nextParam && nextParam.startsWith("/") && !nextParam.startsWith("//") ? nextParam : localePath(lang, "/");
  const [step, setStep] = useState<Step>("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const send = (e?: React.FormEvent) => {
    e?.preventDefault();
    setError(null);
    start(async () => {
      if (!EMAIL.test(email.trim())) {
        setError(a.emailInvalid);
        return;
      }
      const { error: err } = await authClient.emailOtp.sendVerificationOtp({ email: email.trim(), type: "sign-in" });
      if (err) setError(a.failed);
      else {
        setCode("");
        setStep("code");
      }
    });
  };

  // Off to Google or Strava; they send the visitor back to `next`.
  const social = (provider: "google" | "strava") =>
    start(async () => {
      setError(null);
      const { error: err } = await authClient.signIn.social({ provider, callbackURL: next });
      if (err) setError(a.failed);
    });

  const verify = (value = code) => {
    setError(null);
    start(async () => {
      const { error: err } = await authClient.signIn.emailOtp({ email: email.trim(), otp: value });
      if (err) {
        setError(err.status && err.status < 500 ? a.codeWrong : a.failed);
        return;
      }
      setStep("done");
      router.replace(next);
      router.refresh();
    });
  };

  return (
    <Column as="main" id="main" fillWidth flex={1} center paddingX="16" paddingY="64" overflow="hidden">
      <Background
        position="absolute"
        top="0"
        left="0"
        fill
        pointerEvents="none"
        dots={{ display: true, size: "16", color: "brand-alpha-strong", opacity: 40 }}
        mask={{ x: "50%", y: "40%", radius: "50svh" }}
        gradient={{
          display: true,
          x: "50%",
          y: "0%",
          width: "80%",
          height: "80%",
          colorStart: "brand-alpha-medium",
          colorEnd: "static-transparent",
        }}
      />

      <Row fillWidth maxWidth="l" radius="xl" overflow="hidden" background="surface" shadow="l" m={{ maxWidth: "28rem" }}>
        <LoginCover />
        <Column flex={1} minWidth="0" horizontal="center" vertical="center">
          <Column maxWidth="xs" gap="24" padding="32" s={{ padding: "24" }}>
            <Column horizontal="center" gap="12">
              <Logo icon={{ light: "/brand/mark-light.svg", dark: "/brand/mark-dark.svg" }} size="l" />
              <Heading as="h1" textVariant="heading-strong-xl" align="center" marginTop="8">
                {step === "email" ? a.heading : step === "code" ? a.checkHeading : a.signedIn}
              </Heading>
              {step !== "done" && (
                <Text textVariant="body-default-s" onBackground="neutral-weak" align="center" wrap="balance">
                  {step === "email" ? a.lead : fill(a.checkLead, { email })}
                </Text>
              )}
            </Column>

            {error && <Feedback tone="danger" description={error} />}

            {step === "email" && (strava || google) && (
              <Column fillWidth gap="8">
                {google && (
                  <Button type="button" fillWidth size="l" variant="secondary" prefixIcon="google" loading={pending} onClick={() => social("google")}>
                    {a.google}
                  </Button>
                )}
                {strava && (
                  <Column fillWidth gap="8">
                    {/* Strava's own "Connect with Strava" artwork, unchanged, as their brand rules ask. */}
                    <Row
                      as="button"
                      type="button"
                      fillWidth
                      center
                      paddingY="4"
                      radius="m"
                      cursor="interactive"
                      disabled={pending}
                      aria-label={a.strava}
                      onClick={() => social("strava")}
                      style={{ opacity: pending ? 0.6 : 1 }}
                    >
                      <Image src="/brand/strava/connect-orange.svg" alt="" width={237} height={48} unoptimized priority />
                    </Row>
                    <Text textVariant="label-default-xs" onBackground="neutral-weak" align="center" wrap="balance">
                      {a.stravaLead}
                    </Text>
                  </Column>
                )}
                <Row fillWidth vertical="center" gap="12" paddingTop="8">
                  <Line flex={1} />
                  <Text textVariant="label-default-xs" onBackground="neutral-weak">
                    {a.orEmail}
                  </Text>
                  <Line flex={1} />
                </Row>
              </Column>
            )}

            {step !== "done" && <Steps step={step} labels={[a.stepEmail, a.stepCode]} />}

            {step === "email" && (
              <form onSubmit={send} noValidate>
                <Column fillWidth gap="12">
                  <Input
                    id="login-email"
                    type="email"
                    label={a.email}
                    placeholder={a.emailPlaceholder}
                    autoComplete="email"
                    inputMode="email"
                    required
                    value={email}
                    onValueChange={setEmail}
                  />
                  <Button type="submit" fillWidth size="l" loading={pending} disabled={!email.trim()}>
                    {a.sendCode}
                  </Button>
                  <Button type="button" fillWidth size="l" variant="secondary" prefixIcon="key" disabled>
                    {a.passkey}
                  </Button>
                  <Text textVariant="label-default-xs" onBackground="neutral-weak" align="center">
                    {a.passkeySoon}
                  </Text>
                </Column>
              </form>
            )}

            {step === "code" && (
              <Column fillWidth gap="16">
                <Row fillWidth horizontal="center">
                  <OTPInput
                    length={6}
                    value={code}
                    onValueChange={setCode}
                    onComplete={(v) => verify(v)}
                    disabled={pending}
                    autoFocus
                    labels={{ group: a.code, digit: (n, total) => fill(a.digit, { n, total }) }}
                    error={!!error}
                  />
                </Row>
                <Button fillWidth size="l" loading={pending} disabled={code.length < 6} onClick={() => verify()}>
                  {a.verify}
                </Button>
                <Row fillWidth center gap="4" wrap>
                  <Text textVariant="label-default-s" onBackground="neutral-weak">
                    {a.noCode}
                  </Text>
                  <SmartLink href="#" onClick={(e) => { e.preventDefault(); send(); }}>
                    {a.resend}
                  </SmartLink>
                  <Text textVariant="label-default-s" onBackground="neutral-weak" aria-hidden>
                    ·
                  </Text>
                  <SmartLink href="#" onClick={(e) => { e.preventDefault(); setError(null); setStep("email"); }}>
                    {a.otherEmail}
                  </SmartLink>
                </Row>
              </Column>
            )}

            {dev && step !== "done" && (
              <Text textVariant="label-default-xs" onBackground="neutral-weak" align="center">
                {a.devNote}
              </Text>
            )}
          </Column>
        </Column>
      </Row>
    </Column>
  );
}

/** Two numbered dots: where you are in the sign-in. */
function Steps({ step, labels }: { step: Step; labels: [string, string] }) {
  const steps: Step[] = ["email", "code"];
  return (
    <Row as="ol" fillWidth gap="8" center margin="0" padding="0" style={{ listStyle: "none" }}>
      {steps.map((item, index) => {
        const current = step === item;
        return (
          <Row as="li" key={item} gap="8" vertical="center" aria-current={current ? "step" : undefined}>
            <Row
              center
              width="32"
              height="32"
              minWidth="32"
              minHeight="32"
              radius="full"
              solid={current ? "brand-strong" : undefined}
              background={current ? undefined : "neutral-alpha-weak"}
            >
              <Text textVariant="label-default-xs" onSolid={current ? "brand-strong" : undefined} onBackground={current ? undefined : "neutral-weak"}>
                {index + 1}
              </Text>
            </Row>
            <Text textVariant="label-default-s" onBackground={current ? "neutral-strong" : "neutral-weak"}>
              {labels[index]}
            </Text>
            {index === 0 && <Row width="32" height="2" background="neutral-alpha-weak" radius="full" />}
          </Row>
        );
      })}
    </Row>
  );
}
