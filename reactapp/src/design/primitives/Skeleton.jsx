import { cn } from "../lib/cn";

/**
 * Skeleton — placeholder block for loading content.
 *
 * Purely decorative: hidden from assistive tech (aria-hidden). Pair it with a
 * live region elsewhere when the loading state needs to be announced.
 *
 * <Skeleton className="h-4 w-32" />           // size via utilities
 * <Skeleton width={120} height={16} rounded="full" />
 */
export default function Skeleton({
  width,
  height,
  rounded = "md",
  className,
  ...props
}) {
  const radius = {
    sm: "rounded-sm",
    md: "rounded-md",
    lg: "rounded-lg",
    card: "rounded-card",
    full: "rounded-full",
  }[rounded] || "rounded-md";

  return (
    <span
      aria-hidden="true"
      style={{ width, height }}
      className={cn("block animate-pulse bg-white/10", radius, className)}
      {...props}
    />
  );
}
