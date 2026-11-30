import { forwardRef } from "react";
import { cn } from "../lib/cn";

/**
 * IconButton — a square, icon-only control.
 *
 * `label` is required: it becomes the accessible name (aria-label), so screen
 * readers never announce an unnamed button.
 * Sizes: sm | md | lg
 */

const SIZES = {
  sm: "h-8 w-8 [&>svg]:h-4 [&>svg]:w-4",
  md: "h-10 w-10 [&>svg]:h-5 [&>svg]:w-5",
  lg: "h-11 w-11 [&>svg]:h-5 [&>svg]:w-5",
};

const VARIANTS = {
  ghost: "text-ink-muted hover:text-ink hover:bg-white/5",
  secondary:
    "bg-surface-3/70 text-ink border border-white/10 hover:bg-surface-3/90",
  accent: "bg-accent text-white hover:bg-accent/90 shadow-panel",
  danger: "text-state-danger hover:bg-state-danger/10",
};

const IconButton = forwardRef(function IconButton(
  {
    label,
    children,
    variant = "ghost",
    size = "md",
    type = "button",
    disabled = false,
    className,
    ...props
  },
  ref
) {
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled}
      aria-label={label}
      title={label}
      className={cn(
        "inline-flex items-center justify-center rounded-field transition-colors",
        "duration-fast ease-spatial",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-soft",
        "focus-visible:ring-offset-2 focus-visible:ring-offset-surface-1",
        "disabled:cursor-not-allowed disabled:opacity-50",
        SIZES[size] || SIZES.md,
        VARIANTS[variant] || VARIANTS.ghost,
        className
      )}
      {...props}
    >
      {children}
    </button>
  );
});

export default IconButton;
