import { Background } from "@once-ui-system/core";
import type { PageEffects } from "../resources/once-ui.config";

/**
 * Once UI's Background layers from an `effects` config, behind the content.
 * `fixed` pins them to the viewport (the site); otherwise they fill the
 * nearest positioned parent (the theme lab's previews). Renders nothing when
 * every layer is off.
 */
export function PageBackground({ effects, fixed = false }: { effects: PageEffects; fixed?: boolean }) {
  const { mask, gradient, dots, grid, lines } = effects;
  if (!gradient.display && !dots.display && !grid.display && !lines.display) return null;
  return (
    <Background
      aria-hidden
      position={fixed ? "fixed" : "absolute"}
      top="0"
      left="0"
      pointerEvents="none"
      style={{ zIndex: 0 }}
      mask={mask.display ? { cursor: mask.cursor, x: mask.x, y: mask.y, radius: mask.radius } : undefined}
      gradient={gradient}
      dots={dots}
      grid={grid}
      lines={lines}
    />
  );
}
