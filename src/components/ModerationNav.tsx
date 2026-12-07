"use client";

import { Column, Text, ToggleButton, useSidebar } from "@once-ui-system/core";
import { usePathname } from "next/navigation";
import { localePath } from "../i18n";
import { useI18n } from "../i18n/I18nProvider";

export function ModerationNav() {
  const {lang,t} = useI18n();
  const pathname = usePathname();
  const {setMobileOpen} = useSidebar();
  const sr = lang === "sr";
  const links = [
    ["/review", sr ? "Pregled" : "Overview"],
    ["/review/manage/races", sr ? "Sve trke" : "All races"],
    ["/review/manage/users", sr ? "Korisnici" : "Users"],
    ["/review/manage/organizers", sr ? "Organizatori" : "Organizers"],
    ["/theme", t.themeLab.title],
  ];
  return <Column as="nav" aria-label={t.dashboard.admin} gap="4">
    <Text textVariant="label-strong-s">{t.dashboard.admin}</Text>
    {links.map(([path,label]) => {
      const href = localePath(lang,path);
      const selected = pathname === href;
      return <ToggleButton key={path} href={href} selected={selected} aria-current={selected ? "page" : undefined}
        onClick={()=>setMobileOpen(false)} horizontal="start" label={label}/>;
    })}
  </Column>;
}
