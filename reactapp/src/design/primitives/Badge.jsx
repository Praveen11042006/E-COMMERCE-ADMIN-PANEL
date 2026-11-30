import { cn } from "../lib/cn";

/**
 * Badge — small non-interactive label.
 *
 * Tones: neutral | accent | success | warning | danger | info
 * Variants: subtle (default, tinted) | solid | outline
 */

const TONES = {
  neutral: {
    subtle: "bg-white/[0.06] text-ink-muted",
    solid: "bg-ink-muted text-surface-0",
    outline: "border border-white/15 text-ink-muted",
  },
  accent: {
    subtle: "bg-accent/15 text-accent-soft",
    solid: "bg-accent text-white",
    outline: "border border-accent/40 text-accent-soft",
  },
  success: {
    subtle: "bg-state-success/15 text-state-success",
    solid: "bg-state-success text-surface-0",
    outline: "border border-state-success/40 text-state-success",
  },
  warning: {
    subtle: "bg-state-warning/15 text-state-warning",
    solid: "bg-state-warning text-surface-0",
    outline: "border border-state-warning/40 text-state-warning",
  },
  danger: {
    subtle: "bg-state-danger/15 text-state-danger",
    solid: "bg-state-danger text-surface-0",
    outline: "border border-state-danger/40 text-state-danger",
  },
  info: {
    subtle: "bg-state-info/15 text-state-info",
    solid: "bg-state-info text-surface-0",
    outline: "border border-state-info/40 text-state-info",
  },
};

const SIZES = {
  sm: "px-2 py-0.5 text-caption",
  md: "px-2.5 py-1 text-label",
};

export default function Badge({
  children,
  tone = "neutral",
  variant = "subtle",
  size = "sm",
  uppercase = false,
  className,
  ...props
}) {
  const palette = TONES[tone] || TONES.neutral;

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-pill font-medium",
        SIZES[size] || SIZES.sm,
        palette[variant] || palette.subtle,
        uppercase && "uppercase tracking-wide",
        className
      )}
      {...props}
    >
      {children}
    </span>
  );
}
