import { forwardRef } from "react";
import { cn } from "../lib/cn";
import Spinner from "./Spinner";

/**
 * Button — the primary interactive control.
 *
 * Dark spatial surface by default; every colour comes from design tokens.
 * Variants: primary | secondary | outline | ghost | danger | success
 * Sizes:    sm | md | lg
 */

const BASE =
  "inline-flex items-center justify-center gap-2 rounded-field font-medium " +
  "select-none whitespace-nowrap transition-[background-color,box-shadow,transform,color] " +
  "duration-fast ease-spatial " +
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-soft " +
  "focus-visible:ring-offset-2 focus-visible:ring-offset-surface-1 " +
  "disabled:cursor-not-allowed disabled:opacity-50 " +
  "motion-safe:active:translate-y-px";

const VARIANTS = {
  primary:
    "bg-accent text-white shadow-panel hover:bg-accent/90 active:bg-accent/80",
  secondary:
    "bg-surface-3/70 text-ink border border-white/10 hover:bg-surface-3/90",
  outline:
    "bg-transparent text-accent-soft border border-accent/50 hover:bg-accent/10",
  ghost: "bg-transparent text-ink-muted hover:text-ink hover:bg-white/5",
  danger:
    "bg-state-danger text-surface-0 font-semibold hover:bg-state-danger/90",
  success:
    "bg-state-success text-surface-0 font-semibold hover:bg-state-success/90",
};

const SIZES = {
  sm: "h-9 px-3 text-label",
  md: "h-11 px-4 text-body",
  lg: "h-12 px-6 text-body",
};

const Button = forwardRef(function Button(
  {
    children,
    variant = "primary",
    size = "md",
    type = "button",
    loading = false,
    disabled = false,
    fullWidth = false,
    className,
    ...props
  },
  ref
) {
  const isDisabled = disabled || loading;

  return (
    <button
      ref={ref}
      type={type}
      disabled={isDisabled}
      aria-busy={loading || undefined}
      className={cn(
        BASE,
        VARIANTS[variant] || VARIANTS.primary,
        SIZES[size] || SIZES.md,
        fullWidth && "w-full",
        className
      )}
      {...props}
    >
      {loading && <Spinner size="sm" label="" />}
      {children}
    </button>
  );
});

export default Button;
