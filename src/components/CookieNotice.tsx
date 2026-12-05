"use client";

import { Button, Column, Heading, Row, Text } from "@once-ui-system/core";
import { useSyncExternalStore } from "react";
import { useI18n } from "../i18n/I18nProvider";

const key = "mytrails.cookie-notice.v1";
const listeners = new Set<() => void>();
let dismissed = false;

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

function showNotice() {
  if (dismissed) return false;
  try {
    return localStorage.getItem(key) !== "seen";
  } catch {
    return true;
  }
}

export function CookieNotice() {
  const visible = useSyncExternalStore(subscribe, showNotice, () => false);
  const { t } = useI18n();
  const labels = t.raceBlocks;
  if (!visible) return null;

  return (
    <Row as="aside" aria-label={labels.cookies} position="fixed" bottom="24" left="16" right="16" zIndex={10}
      horizontal="center" pointerEvents="none" s={{ bottom: "88px" }}>
      <Row maxWidth="m" pointerEvents="auto" background="page" radius="l" shadow="l" padding="16"
        gap="16" vertical="center" horizontal="between" s={{ direction: "column", vertical: "start" }}>
        <Column gap="4">
          <Heading as="h2" textVariant="heading-strong-s">{labels.cookies}</Heading>
          <Text textVariant="body-default-s" onBackground="neutral-weak">{labels.cookieText}</Text>
        </Column>
        <Button size="s" onClick={() => {
          dismissed = true;
          try { localStorage.setItem(key, "seen"); } catch {}
          listeners.forEach((listener) => listener());
        }}>{labels.cookieConfirm}</Button>
      </Row>
    </Row>
  );
}
