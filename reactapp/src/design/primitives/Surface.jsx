import { forwardRef } from "react";
import { cn } from "../lib/cn";

/**
 * Surface — the layering primitive every panel/card sits on.
 *
 * Elevation ladder (matches the token scale):
 *   0 canvas · 1 base · 2 raised card · 3 floating / hovered
 *
 * `glass` swaps the fill for the frosted token; `inset` renders a well
 * (table headers, code blocks, disabled areas).
 */

const ELEVATION = {
  0: "bg-surface-0",
  1: "bg-surface-1 border border-white/[0.06]",
  2: "bg-surface-2 border border-white/[0.08] shadow-panel",
  3: "bg-surface-3 border border-white/10 shadow-lift",
};

const RADIUS = {
  none: "rounded-none",
  field: "rounded-field",
  card: "rounded-card",
  panel: "rounded-panel",
  slab: "rounded-slab",
};

const Surface = forwardRef(function Surface(
  {
    as,
    elevation = 1,
    radius = "card",
    glass = false,
    inset = false,
    className,
    children,
    ...props
  },
  ref
) {
  const Tag = as || "div";

  return (
    <Tag
      ref={ref}
      className={cn(
        RADIUS[radius] || RADIUS.card,
        inset
          ? "bg-surface-inset border border-white/[0.06]"
          : glass
            ? "bg-glass border border-white/10 backdrop-blur-glass shadow-panel"
            : ELEVATION[elevation] || ELEVATION[1],
        className
      )}
      {...props}
    >
      {children}
    </Tag>
  );
});

export default Surface;
