import { Inbox } from "lucide-react";
import { cn } from "../lib/cn";

/**
 * EmptyState — shown when a collection legitimately has no rows.
 * Distinct from ErrorState: nothing failed, there is simply nothing yet.
 */
export default function EmptyState({
  icon,
  title = "Nothing here yet",
  description,
  action,
  compact = false,
  className,
  ...props
}) {
  const Icon = icon || Inbox;

  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center text-center",
        compact ? "gap-2 py-8" : "gap-3 py-14",
        className
      )}
      {...props}
    >
      <span
        aria-hidden="true"
        className="flex h-12 w-12 items-center justify-center rounded-panel bg-white/[0.05] text-ink-subtle"
      >
        <Icon className="h-5 w-5" />
      </span>
      <p className="text-h3 font-semibold text-ink">{title}</p>
      {description && (
        <p className="max-w-sm text-label text-ink-muted">{description}</p>
      )}
      {action && <div className="mt-1">{action}</div>}
    </div>
  );
}
