"use client";

import { Button } from "@once-ui-system/core";
import { useRouter } from "next/navigation";

export function ThemeLabBack({ fallback, label }: { fallback: string; label: string }) {
  const router = useRouter();

  function goBack() {
    if (window.history.length > 1) router.back();
    else router.push(fallback);
  }

  return <Button size="m" variant="secondary" prefixIcon="chevronLeft" onClick={goBack}>{label}</Button>;
}
