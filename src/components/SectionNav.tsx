"use client";

import { Column, Icon, Row, Text, ToggleButton, type IconName } from "@once-ui-system/core";
import { useEffect, useState } from "react";

export type NavSection = { id: string; label: string; icon: IconName };

/**
 * Side navigation for a long page, after Once UI's Forum1 block: one row per
 * section, jumping to it, with the section you're reading selected.
 */
export function SectionNav({ title, sections }: { title: string; sections: NavSection[] }) {
  const [active, setActive] = useState(sections[0]?.id);

  useEffect(() => {
    const els = sections.map((s) => document.getElementById(s.id)).filter((el): el is HTMLElement => !!el);
    // A section counts as "being read" once its top passes the upper third of the screen.
    const pick = () => {
      const line = window.innerHeight / 3;
      let current = els[0]?.id;
      for (const el of els) if (el.getBoundingClientRect().top <= line) current = el.id;
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) current = els.at(-1)?.id ?? current;
      setActive(current);
    };
    pick();
    window.addEventListener("scroll", pick, { passive: true });
    window.addEventListener("resize", pick);
    return () => {
      window.removeEventListener("scroll", pick);
      window.removeEventListener("resize", pick);
    };
  }, [sections]);

  return (
    <Column as="nav" aria-label={title} fillWidth paddingY="8" gap="12">
      <Text onBackground="neutral-weak" marginLeft="12" textVariant="label-default-s">
        {title}
      </Text>
      <Column fillWidth gap="4">
        {sections.map((s) => {
          const on = s.id === active;
          return (
            <ToggleButton key={s.id} fillWidth horizontal="start" href={`#${s.id}`} selected={on} aria-current={on ? "location" : undefined}>
              <Row vertical="center" gap="12">
                <Icon size="xs" name={s.icon} onBackground={on ? "brand-strong" : "neutral-weak"} />
                <Text textVariant="label-default-s" onBackground={on ? "neutral-strong" : "neutral-medium"}>
                  {s.label}
                </Text>
              </Row>
            </ToggleButton>
          );
        })}
      </Column>
    </Column>
  );
}
