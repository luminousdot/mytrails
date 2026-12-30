"use client";

import { usePathname } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import type { Unread } from "../../lib/coaching/talk";
import { loadUnread } from "./api";

const NONE: Unread = { mine: 0, runners: {} };
const UnreadContext = createContext<Unread & { refresh: () => void }>({ ...NONE, refresh: () => {} });

/** How many messages wait, for the menus. Asked on every page, each minute while the window is looked at, and when it is looked at again. */
export function UnreadProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [unread, setUnread] = useState(NONE);
  const refresh = useCallback(async () => {
    if (document.visibilityState !== "visible") return;
    const r = await loadUnread();
    if (r.status === 200) setUnread({ ...NONE, ...r.data });
  }, []);
  useEffect(() => { void Promise.resolve().then(refresh); }, [pathname, refresh]);
  useEffect(() => {
    const timer = setInterval(refresh, 60_000);
    document.addEventListener("visibilitychange", refresh);
    return () => { clearInterval(timer); document.removeEventListener("visibilitychange", refresh); };
  }, [refresh]);
  return <UnreadContext value={{ ...unread, refresh }}>{children}</UnreadContext>;
}

const never = () => () => {};
/**
 * None while the part asking is still hydrating. The runner list arrives later than the
 * frame, so the count can be here first, and wouldn't match the server's HTML.
 */
export function useUnread() {
  const unread = useContext(UnreadContext);
  const hydrated = useSyncExternalStore(never, () => true, () => false);
  return hydrated ? unread : { ...NONE, refresh: unread.refresh };
}
/** As a badge shows it: nothing for none, and never longer than "9+". */
export const badge = (n: number | undefined) => (n ? (n > 9 ? "9+" : String(n)) : undefined);
