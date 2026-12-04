import { Column, Grid, Heading, Text } from "@once-ui-system/core";
import { notFound } from "next/navigation";
import { TopBar } from "../../../components/TopBar";
import { Summi } from "../../../components/Summi";

// A dev-only sheet of the mascot's moods and states, for design review.
const POSES = [
  { label: "idle · neutral", props: { mood: "neutral" } },
  { label: "happy", props: { mood: "happy" } },
  { label: "excited", props: { mood: "excited" } },
  { label: "thinking", props: { state: "thinking" } },
  { label: "sleeping", props: { state: "sleeping" } },
  { label: "confused", props: { mood: "confused" } },
  { label: "sad", props: { mood: "sad" } },
  { label: "wink", props: { mood: "wink" } },
] as const;

export default function MascotSheet() {
  if (process.env.NODE_ENV === "production") notFound();
  return (
    <>
      <TopBar />
      <Column as="main" id="main" fillWidth horizontal="center" paddingX="24" paddingY="48">
        <Column maxWidth="l" gap="32" fillWidth>
          <Heading as="h1" textVariant="display-strong-s">
            Summi
          </Heading>
          <Grid columns="4" gap="24" s={{ columns: "2" }}>
            {POSES.map(({ label, props }) => (
              <Column key={label} horizontal="center" gap="8" padding="16" radius="l" border background="surface">
                <Summi size="l" {...props} />
                <Text textVariant="label-default-s" onBackground="neutral-weak">
                  {label}
                </Text>
              </Column>
            ))}
          </Grid>
        </Column>
      </Column>
    </>
  );
}
