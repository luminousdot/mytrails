"use client";

import { ConfirmButton } from "@once-ui-system/core";
import { useRef, type ReactNode } from "react";
import { useI18n } from "../i18n/I18nProvider";

export function CancelRegistration({ action, children }: {
  action: (data: FormData) => Promise<void>;
  children?: ReactNode;
}) {
  const { t } = useI18n();
  const form = useRef<HTMLFormElement>(null);
  return (
    <form action={action} ref={form}>
      {children}
      <ConfirmButton type="button" variant="tertiary" size="s" label={t.registration.cancel}
        labels={{ confirm: t.registration.confirmCancel, armed: t.registration.confirmCancel }}
        onConfirm={() => form.current?.requestSubmit()} />
    </form>
  );
}
