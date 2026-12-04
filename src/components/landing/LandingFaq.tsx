"use client";

import { Accordion, Card, Column, Heading, Icon, Line, Row, Tag, Text } from "@once-ui-system/core";
import { useState } from "react";
import { fill } from "../../i18n";
import { useI18n } from "../../i18n/I18nProvider";

/** The Once UI "FAQ 6" block: topics on the left, their questions as accordions on the right. */
export function LandingFaq({ countries }: { countries: number }) {
  const { t } = useI18n();
  const l = t.landing;
  const categories = l.faq;
  const [activeCategory, setActiveCategory] = useState(categories[0].id);
  const active = categories.find((category) => category.id === activeCategory) ?? categories[0];

  return (
    <Column fillWidth horizontal="center" gap="48">
      <Column maxWidth="l" gap="8" paddingX="l">
        <Heading as="h2" textVariant="display-strong-m">
          {l.faqTitle}
        </Heading>
        <Text textVariant="body-default-l" onBackground="neutral-weak" wrap="balance">
          {l.faqLead}
        </Text>
      </Column>

      <Row maxWidth="l" gap="24" paddingX="l" s={{ direction: "column" }}>
        <Column minWidth="16rem" maxWidth="20rem" gap="8" role="tablist" aria-label={l.faqTitle} s={{ maxWidth: "100%" }}>
          {categories.map((category) => {
            const on = activeCategory === category.id;
            return (
              <Card
                key={category.id}
                role="tab"
                aria-selected={on}
                fillWidth
                gap="12"
                padding="12"
                radius="l"
                border={on ? "brand-alpha-medium" : "neutral-alpha-weak"}
                background={on ? "brand-alpha-weak" : "transparent"}
                vertical="center"
                onClick={() => setActiveCategory(category.id)}
              >
                <Icon name={category.icon} size="s" onBackground={on ? "brand-medium" : "neutral-weak"} />
                <Column gap="2" flex={1} horizontal="start">
                  <Text textVariant="label-default-s">{category.label}</Text>
                  <Text textVariant="label-default-xs" onBackground="neutral-weak">
                    {fill(l.faqCount, { n: category.items.length })}
                  </Text>
                </Column>
              </Card>
            );
          })}
        </Column>

        <Line vert hide s={{ hide: true }} background="neutral-alpha-weak" />

        <Column fillWidth flex={1} gap="16" role="tabpanel">
          <Row gap="8" vertical="center">
            <Tag size="s">{active.label}</Tag>
          </Row>
          <Column fillWidth gap="8">
            {active.items.map((item) => (
              <Column key={item.q} fillWidth border radius="l" padding="4" background="overlay">
                <Accordion title={<Text textVariant="body-default-s">{item.q}</Text>}>
                  <Text textVariant="body-default-s" onBackground="neutral-medium">
                    {fill(item.a, { n: countries })}
                  </Text>
                </Accordion>
              </Column>
            ))}
          </Column>
        </Column>
      </Row>
    </Column>
  );
}
