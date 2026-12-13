"use client";

import { Background, Row } from "@once-ui-system/core";

/** Once UI block "Background2": colourful rays with a glow that follows the cursor. */
// The block has a fixed height, so it fades out at the bottom instead of ending on a hard line.
const fadeOut = "linear-gradient(to bottom, black 55%, transparent)";

export const Background2: React.FC<React.ComponentProps<typeof Row>> = ({ style, ...flex }) => {
  return (
    <Row
      position="absolute"
      top="0"
      left="0"
      fill
      overflow="hidden"
      aria-hidden
      pointerEvents="none"
      style={{ maskImage: fadeOut, WebkitMaskImage: fadeOut, ...style }}
      {...flex}
    >
      <Background
        mask={{ x: "60%", y: 0, radius: "100vh" }}
        gradient={{
          display: true,
          tilt: -35,
          height: "75%",
          width: "150%",
          x: "100%",
          y: "40%",
          colorStart: "accent-solid-medium",
          colorEnd: "static-transparent",
        }}
        dots={{ display: true, size: "2", color: "accent-solid-medium", opacity: 50 }}
      />
      <Background
        position="absolute"
        top="0"
        left="0"
        themeSolid="color"
        mask={{ cursor: true, radius: "100vh" }}
        gradient={{
          display: true,
          opacity: 100,
          tilt: -35,
          height: "50%",
          width: "120%",
          x: "80%",
          y: "50%",
          colorStart: "brand-solid-strong",
          colorEnd: "static-transparent",
        }}
      />
      <Background
        position="absolute"
        top="0"
        left="0"
        mask={{ x: 0, y: "100%", radius: "150vh" }}
        gradient={{
          display: true,
          opacity: 100,
          tilt: -35,
          height: "100%",
          width: "120%",
          x: "25%",
          y: "50%",
          colorStart: "page-background",
          colorEnd: "static-transparent",
        }}
      />
    </Row>
  );
};
