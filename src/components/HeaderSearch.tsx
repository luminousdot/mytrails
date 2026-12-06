"use client";

import { Button, Row, IconButton, Kbar, type KbarItem } from "@once-ui-system/core";
import { usePathname } from "next/navigation";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { localePath } from "../i18n";
import { useI18n } from "../i18n/I18nProvider";
import { useRaceIndex } from "../lib/race-index";
import { countryName, fold, formatDates, place, seriesName } from "../lib/race-utils";

const subscribePlatform = () => () => {};
const platformShortcut = () => /Mac|iPhone|iPad/.test(navigator.platform) ? "⌘ K" : "Ctrl K";

/** The home page's filter bar; the header search hides while it is on screen. */
export const FILTERS_ID = "race-filters";

// Accent-blind, every word must match: "divca zima" finds "Divča Winter Trail" in Zlatibor.
function search(items: KbarItem[], query: string): KbarItem[] {
  const words = fold(query).split(/\s+/).filter(Boolean);
  if (!words.length) return items;
  return items.filter((item) => {
    const hay = fold(`${item.name} ${item.keywords ?? ""}`);
    return words.every((w) => hay.includes(w));
  });
}

/**
 * A search icon in the header that opens Once UI's Kbar over the whole calendar:
 * races, series and the main pages. ⌘K / Ctrl+K opens it too. On the home page
 * it appears once the filter bar has scrolled away, so two searches never show.
 */
export function HeaderSearch({ expanded = false }: { expanded?: boolean }) {
  const { lang, t } = useI18n();
  const { races, series } = useRaceIndex();
  const pathname = usePathname();
  const shortcut = useSyncExternalStore(subscribePlatform, platformShortcut, () => "Ctrl K");
  const [open, setOpen] = useState(false);
  // Which page the filter bar was last seen on; another page has none.
  const [seen, setSeen] = useState<{ path: string; visible: boolean } | null>(null);
  const filtersVisible = seen?.path === pathname && seen.visible;

  useEffect(() => {
    const el = document.getElementById(FILTERS_ID);
    if (!el) return;
    // The sticky header covers the top 64px, so a bar under it counts as gone.
    const io = new IntersectionObserver(([entry]) => setSeen({ path: pathname, visible: entry.isIntersecting }), {
      rootMargin: "-64px 0px 0px 0px",
    });
    io.observe(el);
    return () => io.disconnect();
  }, [pathname]);

  const items = useMemo<KbarItem[]>(
    () => [
      ...races.map((r) => ({
        id: `race-${r.id}`,
        name: r.name,
        section: t.search.races,
        shortcut: [],
        keywords: [r.city, r.country, countryName(r.country, lang), ...(r.series ?? []).map((s) => s.title)]
          .filter(Boolean)
          .join(" "),
        description: `${formatDates(r, lang, false, true)} · ${place(r, lang)}`,
        href: localePath(lang, `/races/${r.slug}`),
        icon: "mapPin" as const,
      })),
      ...series.map((s) => ({
        id: `series-${s.slug}`,
        name: seriesName(s.title).short,
        section: t.search.series,
        shortcut: [],
        keywords: `${s.title} ${s.slug}`,
        href: localePath(lang, `/series/${s.slug}`),
        icon: "flag" as const,
      })),
      { id: "page-home", name: t.search.home, section: t.search.pages, shortcut: [], href: localePath(lang, "/"), icon: "home" as const },
      { id: "page-series", name: t.series.nav, section: t.search.pages, shortcut: [], href: localePath(lang, "/series"), icon: "flag" as const },
      { id: "page-org", name: t.nav.organizers, section: t.search.pages, shortcut: [], href: localePath(lang, "/organizers"), icon: "people" as const },
    ],
    [races, series, lang, t],
  );

  return (
    <>
      {!filtersVisible && (
        <>
          {expanded && <Row m={{ hide: true }}>
            <Button className="header-search-trigger" size="s" variant="secondary" data-border="rounded" weight="default" onClick={() => setOpen(true)}>
              <Row gap="8" vertical="center">
                <Row background="neutral-alpha-medium" paddingX="8" paddingY="2" radius="full" textVariant="body-default-xs">
                  {shortcut}
                </Row>
                {t.search.open}
              </Row>
            </Button>
          </Row>}
          <Row hide={expanded} m={{ hide: false }}>
            <IconButton
              className="header-search-trigger"
              variant="tertiary"
              size="s"
              icon="search"
              tooltip={`${t.search.open} (${shortcut})`}
              tooltipPosition="bottom"
              aria-label={t.search.open}
              aria-keyshortcuts="Meta+K Control+K"
              onClick={() => setOpen(true)}
            />
          </Row>
        </>
      )}
      <Kbar
        items={items}
        open={open}
        onOpenChange={setOpen}
        filter={search}
        placeholder={t.search.placeholder}
        labels={{
          dialog: t.search.dialog,
          results: t.search.results,
          noResults: t.search.noResults,
          navigate: t.search.navigate,
          goTo: t.search.goTo,
        }}
      />
    </>
  );
}
