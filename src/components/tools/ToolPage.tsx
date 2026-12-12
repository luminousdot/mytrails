import { Column, Heading, Media, Row, SmartLink, Text } from "@once-ui-system/core";
import type { ReactNode } from "react";
import { localePath, type Dictionary, type Locale } from "../../i18n";
import { PageIntro } from "../organizer/PageIntro";
import { TopBar } from "../TopBar";
import { sizedToolPhoto, toolPhoto, type ToolPhoto } from "../../lib/tool-photos";
import { Background2 } from "./Background2";
import { ToolPhotoCards, ToolSideNav, type ToolKey } from "./ToolBits";

/** Frame for one tool's page: hero photo, trail, title, lead, the tool, then the other tools. */
export function ToolPage({
  lang,
  t,
  tool,
  title,
  lead,
  children,
}: {
  lang: Locale;
  t: Dictionary;
  tool: ToolKey;
  title: string;
  lead: string;
  children: ReactNode;
}) {
  const photo = toolPhoto(tool);
  return (
    <>
      <TopBar />
      <Column as="main" id="main" position="relative" fillWidth horizontal="center" paddingX="24" paddingTop="32" paddingBottom="80" s={{ paddingX: "16" }}>
        <Background2 style={{ height: "48rem", zIndex: 0 }} />
        <Row fillWidth horizontal="center" gap="48" position="relative" zIndex={1}>
          <Column as="aside" style={{ width: "14rem", flexShrink: 0 }} position="sticky" top="80" fitHeight paddingTop="4" m={{ hide: true }}>
            <ToolSideNav current={tool} />
          </Column>
          <Column maxWidth="44rem" gap="40" fillWidth>
            {photo && <Hero photo={photo} credit={t.tools.photoCredit} />}
            <PageIntro
              crumbs={[{ label: t.tools.nav, href: localePath(lang, "/tools") }, { label: title }]}
              title={title}
              lead={lead}
            />
            <Column fillWidth className="tool-area">{children}</Column>
            <Column fillWidth gap="20" paddingTop="64" s={{ paddingTop: "24" }}>
              <Heading as="h2" textVariant="heading-strong-l">{t.tools.allTools}</Heading>
              <ToolPhotoCards except={tool} />
            </Column>
          </Column>
        </Row>
      </Column>
    </>
  );
}

/** Wide photo above the title, with the credit Unsplash asks for. */
function Hero({ photo, credit }: { photo: ToolPhoto; credit: string }) {
  const [before, after] = credit.split("{name}");
  return (
    <Column fillWidth position="relative" radius="l" overflow="hidden" style={{ background: photo.color }}>
      <Media src={sizedToolPhoto(photo, 1600)} alt={photo.alt ?? ""} aspectRatio="2 / 1" sizes="(max-width: 768px) 100vw, 704px" priority />
      <Row position="absolute" bottom="8" right="8" paddingX="8" paddingY="2" radius="s" background="surface" style={{ opacity: 0.9 }}>
        <Text textVariant="label-default-xs" onBackground="neutral-medium">
          {before}
          <SmartLink href={photo.profile}>{photo.photographer}</SmartLink>
          {after.replace("Unsplash", "")}
          <SmartLink href={photo.link}>Unsplash</SmartLink>
        </Text>
      </Row>
    </Column>
  );
}
