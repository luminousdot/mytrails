import { Button, Column, Grid, Heading, Text } from "@once-ui-system/core";
import { TopBar } from "../../../components/TopBar";
import { localePath } from "../../../i18n";
import { pageLang } from "../../../i18n/server";

export default async function PlansPage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang, t } = await pageLang(params);
  const labels = t.raceBlocks;
  const plans = [
    { name: labels.runners, price: labels.free, description: labels.runnerLead, href: "/", label: t.common.allRaces },
    { name: labels.organizers, price: labels.paid, description: labels.paidLead, href: "/organizers", label: t.nav.organizers },
  ];
  return (
    <>
      <TopBar />
      <Column as="main" id="main" maxWidth="m" marginX="auto" padding="24" gap="24">
        <Heading as="h1" textVariant="display-strong-s">{labels.plans}</Heading>
        <Grid columns="2" s={{ columns: "1" }} gap="16">
          {plans.map((plan) => (
            <Column key={plan.name} background="surface" radius="l" padding="24" gap="12">
              <Heading as="h2" textVariant="heading-strong-m">{plan.name}</Heading>
              <Text textVariant="heading-strong-s">{plan.price}</Text>
              <Text onBackground="neutral-weak">{plan.description}</Text>
              <Button marginTop="auto" href={localePath(lang, plan.href)}>{plan.label}</Button>
            </Column>
          ))}
        </Grid>
      </Column>
    </>
  );
}
