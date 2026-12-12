"use client";

import { Column, Row, Text } from "@once-ui-system/core";
import { useEffect, useRef, useState } from "react";
import { useI18n } from "../i18n/I18nProvider";
import { authClient } from "../lib/auth/client";

/**
 * A picker for the superadmin (and anyone on a local dev server): hold Option (⌥)
 * and hover to outline what's under the cursor and name its components, so it's
 * clear what to call things in a prompt. Option-click copies the label.
 *
 * Names come from React's own tree. Once UI sets a display name on every component,
 * so those show on the live site too; our own components keep their names only in
 * development, because the production build shortens them.
 */

/** Layout primitives: named only when nothing more specific wraps the element. */
const LAYOUT = new Set(["Column", "Row", "Grid", "Flex"]);
/** Wrappers that say nothing about what's on screen. */
const SKIP = new Set([
  "ServerFlex", "ClientFlex", "ServerGrid", "ClientGrid", "ElementType", "LinkComponent",
  "Fragment", "Suspense", "UiInspector",
]);
/** Next.js's router sits above every page: past it there is nothing of ours. */
const isFramework = (n: string) =>
  /Router|ScrollHandler|TemplateContext|Boundary|Segment|HotReload|DevOverlay/.test(n);
const MAX_NAMES = 4;

type Fiber = { type: unknown; return: Fiber | null; _debugOwner?: Owner | null };
/** In development React records who rendered each element: a client fiber, or a server component's info. */
type Owner = { name?: string; type?: unknown; owner?: Owner | null; _debugOwner?: Owner | null };

function fiberOf(el: Element): Fiber | null {
  const key = Object.keys(el).find((k) => k.startsWith("__reactFiber$"));
  return key ? ((el as unknown as Record<string, Fiber>)[key] ?? null) : null;
}

function rawName(type: unknown): string | null {
  if (!type || typeof type === "string") return null;
  const t = type as { displayName?: string; name?: string; render?: { displayName?: string; name?: string } };
  return t.displayName || t.name || t.render?.displayName || t.render?.name || null;
}

/** "Card › Media › Image", outermost first, plus the nearest section id. */
function describe(el: Element): string {
  const names: string[] = [];
  let layout: string | null = null;
  for (let f = fiberOf(el); f && names.length < MAX_NAMES; f = f.return) {
    const n = rawName(f.type);
    // Minified names (f, x, Tb) carry nothing to prompt with.
    if (!n || !/^[A-Z][A-Za-z0-9]{2,}$/.test(n)) continue;
    if (isFramework(n)) break;
    // Providers, and Once UI's Next.js adapters (NextAdapterImage) that wrap the real element.
    if (SKIP.has(n) || /Providers?$/.test(n) || n.startsWith("NextAdapter") || n.startsWith("Adapter")) continue;
    if (LAYOUT.has(n)) {
      layout ??= n;
      continue;
    }
    if (names[names.length - 1] !== n) names.push(n);
  }
  // Server-rendered parts have no components in the browser tree. In development the
  // element's owner chain still names them (RaceSections › DistanceList).
  if (!names.length) {
    let o = fiberOf(el)?._debugOwner ?? null;
    for (let i = 0; o && i < 12 && names.length < MAX_NAMES; i++) {
      const n = o.name ?? rawName(o.type);
      if (n && isFramework(n)) break;
      if (n && /^[A-Z][A-Za-z0-9]{2,}$/.test(n) && !SKIP.has(n) && !LAYOUT.has(n) && !/Providers?$|Layout$/.test(n) && names[names.length - 1] !== n) names.push(n);
      o = o.owner ?? o._debugOwner ?? null;
    }
  }
  const chain = names.reverse().join(" › ") || layout || el.tagName.toLowerCase();
  const section = el.closest("[id]")?.id;
  return section && section !== "main" ? `${chain}  ·  #${section}` : chain;
}

function useEnabled(): boolean {
  const { data: session } = authClient.useSession();
  const [ok, setOk] = useState(process.env.NODE_ENV === "development");
  useEffect(() => {
    if (ok || !session) return;
    let live = true;
    fetch("/api/superadmin")
      .then((r) => r.json())
      .then((d: { ok?: boolean }) => live && setOk(!!d.ok))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [ok, session]);
  return ok;
}

type Hover = { box: DOMRect; label: string };

export function UiInspector() {
  const enabled = useEnabled();
  return enabled ? <Overlay /> : null;
}

function Overlay() {
  const { t } = useI18n();
  const [hover, setHover] = useState<Hover | null>(null);
  const [copied, setCopied] = useState(false);
  const held = useRef(false);
  const last = useRef<Element | null>(null);

  useEffect(() => {
    const show = (el: Element | null) => {
      last.current = el;
      setHover(el ? { box: el.getBoundingClientRect(), label: describe(el) } : null);
    };
    const stop = () => {
      held.current = false;
      setHover(null);
      setCopied(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Alt" || held.current) return;
      held.current = true;
      const under = last.current;
      if (under) show(under);
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === "Alt") stop();
    };
    const onMove = (e: MouseEvent) => {
      last.current = e.target instanceof Element ? e.target : null;
      if (e.altKey && !held.current) held.current = true;
      if (held.current) show(last.current);
    };
    const onClick = (e: MouseEvent) => {
      if (!e.altKey || !(e.target instanceof Element)) return;
      e.preventDefault();
      e.stopPropagation();
      void navigator.clipboard?.writeText(describe(e.target)).then(() => setCopied(true));
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", stop);
    window.addEventListener("mousemove", onMove, { passive: true });
    window.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", stop);
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("click", onClick, true);
    };
  }, []);

  if (!hover) return null;
  const { box, label } = hover;
  // The label sits above the box, or inside its top edge when there's no room above.
  const top = box.top > 40 ? box.top - 34 : box.top + 6;
  return (
    <>
      <div
        aria-hidden
        style={{
          position: "fixed",
          left: box.left,
          top: box.top,
          width: box.width,
          height: box.height,
          outline: "2px solid var(--brand-solid-strong)",
          outlineOffset: -1,
          borderRadius: 4,
          background: "var(--brand-alpha-weak)",
          pointerEvents: "none",
          zIndex: 2147483646,
        }}
      />
      <Row
        aria-hidden
        solid="brand-strong"
        radius="s"
        paddingX="8"
        paddingY="4"
        gap="12"
        vertical="center"
        style={{
          position: "fixed",
          left: Math.max(4, Math.min(box.left, window.innerWidth - 484)),
          top,
          maxWidth: 480,
          pointerEvents: "none",
          zIndex: 2147483647,
        }}
      >
        <Column>
          <Text variant="code-default-xs" onSolid="brand-strong" style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
            {label}
          </Text>
          <Text variant="label-default-xs" onSolid="brand-medium">
            {copied ? t.inspector.copied : t.inspector.hint}
          </Text>
        </Column>
      </Row>
    </>
  );
}
