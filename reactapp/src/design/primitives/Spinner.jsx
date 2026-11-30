import { cn } from "../lib/cn";

/**
 * Spinner — indeterminate progress.
 *
 * Announces itself with role="status" and a visually hidden label unless
 * `label=""` is passed (use that when the surrounding control already
 * announces busy state, e.g. a loading Button).
 */

const SIZES = {
  xs: "h-3 w-3 border-[1.5px]",
  sm: "h-4 w-4 border-2",
  md: "h-6 w-6 border-2",
  lg: "h-9 w-9 border-[3px]",
};

export default function Spinner({ size = "md", label = "Loading", className }) {
  return (
    <span role="status" className={cn("inline-flex items-center", className)}>
      <span
        aria-hidden="true"
        className={cn(
          "animate-spin rounded-full border-current border-t-transparent",
          "text-accent-soft",
          SIZES[size] || SIZES.md
        )}
      />
      {label ? <span className="sr-only">{label}</span> : null}
    </span>
  );
}
