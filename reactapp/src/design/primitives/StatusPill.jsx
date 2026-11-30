import { cn } from "../lib/cn";
import {
  ORDER_STATUS_TONES,
  PAYMENT_STATUS_TONES,
  RISK_STATUS_TONES,
  STOCK_STATUS_TONES,
  toneClasses,
  toneFor,
} from "../lib/status";

/**
 * StatusPill — a status string rendered with the shared tone mapping.
 *
 *   <StatusPill status="DELIVERED" />                    // dark surface
 *   <StatusPill kind="payment" status="SUCCESS" />
 *   <StatusPill kind="stock" status="Low Stock" surface="light" />
 *
 * The human label is the status text itself; the colour is never the only
 * signal because the word is always visible.
 */

const MAPS = {
  order: ORDER_STATUS_TONES,
  payment: PAYMENT_STATUS_TONES,
  stock: STOCK_STATUS_TONES,
  risk: RISK_STATUS_TONES,
};

export default function StatusPill({
  status,
  kind = "order",
  surface = "dark",
  label,
  size = "sm",
  dot = true,
  className,
  ...props
}) {
  const map = MAPS[kind] || MAPS.order;
  const tone = toneFor(map, status);

  const sizeClass = size === "md" ? "px-2.5 py-1 text-label" : "px-2 py-0.5 text-caption";
  const dotColor = {
    success: "bg-state-success",
    warning: "bg-state-warning",
    danger: "bg-state-danger",
    info: "bg-state-info",
    progress: "bg-accent-soft",
    neutral: "bg-ink-subtle",
  }[tone] || "bg-ink-subtle";

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-pill font-medium",
        sizeClass,
        toneClasses(tone, surface),
        className
      )}
      {...props}
    >
      {dot && (
        <span aria-hidden="true" className={cn("h-1.5 w-1.5 rounded-full", dotColor)} />
      )}
      {label || status || "Unknown"}
    </span>
  );
}
