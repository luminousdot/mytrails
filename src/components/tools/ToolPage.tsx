import { Column, Heading } from "@once-ui-system/core";
import type { ReactNode } from "react";
import { localePath, type Dictionary, type Locale } from "../../i18n";
import { PageIntro } from "../organizer/PageIntro";
import { TopBar } from "../TopBar";
import { ToolCards } from "./ToolBits";

/** Frame for one tool's page: trail, title, lead, the tool, then the other tools. */
export function ToolPage({
  lang,
  t,
  title,
  lead,
  children,
}: {
  lang: Locale;
  t: Dictionary;
  title: string;
  lead: string;
  children: ReactNode;
}) {
  return (
    <>
      <TopBar />
      <Column as="main" id="main" fillWidth horizontal="center" paddingX="24" paddingTop="32" paddingBottom="80" s={{ paddingX: "16" }}>
        <Column maxWidth="m" gap="40">
          <PageIntro
            crumbs={[{ label: t.tools.nav, href: localePath(lang, "/tools") }, { label: title }]}
            title={title}
            lead={lead}
          />
          {children}
        </Column>
        <Column maxWidth="m" gap="20" paddingTop="104" s={{ paddingTop: "64" }}>
          <Heading as="h2" textVariant="heading-strong-l">{t.tools.allTools}</Heading>
          <ToolCards columns="2" />
        </Column>
      </Column>
    </>
  );
}
