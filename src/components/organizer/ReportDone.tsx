"use client";

import { Button, useToast } from "@once-ui-system/core";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useI18n } from "../../i18n/I18nProvider";
import { resolveReport } from "../../server/review-actions";

export function ReportDone({ id }: { id: string }) {
  const { t } = useI18n();
  const router = useRouter();
  const { addToast } = useToast();
  const [busy, setBusy] = useState(false);

  async function run() {
    setBusy(true);
    const result = await resolveReport(id);
    setBusy(false);
    if (!result.ok) {
      addToast({ tone: "danger", message: result.code === "failed" && result.detail ? `${t.review.failed} ${result.detail}` : t.review[result.code] });
      return;
    }
    router.refresh();
  }

  return (
    <Button size="s" variant="secondary" prefixIcon="check" onClick={run} loading={busy} disabled={busy}>
      {t.review.markDone}
    </Button>
  );
}
