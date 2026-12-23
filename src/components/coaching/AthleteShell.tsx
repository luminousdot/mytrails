"use client";

import { SidebarProvider } from "@once-ui-system/core";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import { localePath } from "../../i18n";
import { useI18n } from "../../i18n/I18nProvider";
import { authClient } from "../../lib/auth/client";
import { useCoachingRoles } from "../../lib/coaching/useRoles";
import { PageLinks, PageStrip, SideFrame, useFolded } from "./SideFrame";

/** The runner's frame, the same as the coach's: Plan and Settings, and beside them the pages of each. */
export function AthleteShell({ children }: { children: ReactNode }) {
  const { lang, t } = useI18n();
  const n = t.coaching.runnerNav;
  const s = t.coaching.runner.settings;
  const pathname = usePathname() ?? "";
  const { data: session } = authClient.useSession();
  const roles = useCoachingRoles(session?.user.id);
  // A coach nobody coaches can look at this side, but has no profile to set up.
  const noProfile = roles.coach && !roles.athlete;
  const [folded, setFolded] = useFolded();
  const [panel, setPanel] = useState<HTMLElement | null>(null);
  const plan = localePath(lang, "/coach/training");
  const settings = localePath(lang, "/coach/settings");
  const privacy = localePath(lang, "/coach/settings/privacy");
  const places = [
    { href: plan, icon: "calendar" as const, label: n.plan, current: pathname === plan },
    ...(noProfile ? [] : [{ href: settings, icon: "settings" as const, label: n.settings, current: pathname.startsWith(settings) }]),
  ];
  const second = pathname.startsWith(settings) ? {
    title: s.label,
    pages: [
      { href: settings, icon: "person" as const, label: s.account, current: pathname === settings },
      { href: privacy, icon: "lock" as const, label: s.privacy, current: pathname === privacy },
    ],
  } : null;
  return (
    <SidebarProvider collapsed={folded} onCollapsedChange={setFolded}>
      <SideFrame label={n.label} home={plan} places={places} bare={!second} folded={folded} onFold={setFolded} panelNode={panel} onPanel={setPanel}
        contentWidth="m" panel={second && <PageLinks {...second} />} strip={second && <PageStrip {...second} />}>
        {children}
      </SideFrame>
    </SidebarProvider>
  );
}
