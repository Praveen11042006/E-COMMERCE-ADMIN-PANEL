import { AlertTriangle, RefreshCw } from "lucide-react";
import { cn } from "../lib/cn";
import Button from "./Button";

/**
 * ErrorState — a failed request or unrecoverable view.
 *
 * Uses role="alert" so the message is announced when it appears. The retry
 * action is optional; `children` can carry extra detail or actions.
 */
export default function ErrorState({
  title = "Something went wrong",
  message,
  onRetry,
  retryLabel = "Try again",
  compact = false,
  className,
  children,
  ...props
}) {
  return (
    <div
      role="alert"
      className={cn(
        "flex flex-col items-center justify-center gap-3 rounded-panel border border-state-danger/25 bg-state-danger/[0.06] text-center",
        compact ? "px-4 py-6" : "px-6 py-12",
        className
      )}
      {...props}
    >
      <span
        aria-hidden="true"
        className="flex h-11 w-11 items-center justify-center rounded-pill bg-state-danger/15 text-state-danger"
      >
        <AlertTriangle className="h-5 w-5" />
      </span>

      <p className="text-h3 font-semibold text-ink">{title}</p>
      {message && <p className="max-w-md text-label text-ink-muted">{message}</p>}

      {children}

      {onRetry && (
        <Button
          variant="secondary"
          size="sm"
          onClick={onRetry}
          className="mt-1"
        >
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          {retryLabel}
        </Button>
      )}
    </div>
  );
}
