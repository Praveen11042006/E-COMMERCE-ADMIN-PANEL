import { forwardRef, useId } from "react";
import { cn } from "../lib/cn";

/**
 * Textarea — multi-line labelled field, same a11y contract as Input.
 */
const Textarea = forwardRef(function Textarea(
  {
    label,
    hint,
    error,
    id,
    rows = 4,
    required = false,
    resize = "vertical",
    className,
    containerClassName,
    ...props
  },
  ref
) {
  const autoId = useId();
  const areaId = id || `textarea-${autoId}`;
  const hintId = `${areaId}-hint`;
  const errorId = `${areaId}-error`;
  const describedBy = error ? errorId : hint ? hintId : undefined;

  const resizeClass =
    { none: "resize-none", vertical: "resize-y", both: "resize" }[resize] ||
    "resize-y";

  return (
    <div className={cn("w-full", containerClassName)}>
      {label && (
        <label
          htmlFor={areaId}
          className="mb-1.5 block text-label font-medium text-ink-muted"
        >
          {label}
          {required && (
            <span className="ml-1 text-state-danger" aria-hidden="true">
              *
            </span>
          )}
        </label>
      )}

      <textarea
        ref={ref}
        id={areaId}
        rows={rows}
        required={required}
        aria-invalid={error ? "true" : undefined}
        aria-describedby={describedBy}
        className={cn(
          "w-full rounded-field border bg-surface-inset/80 px-3 py-2.5",
          "text-body text-ink placeholder:text-ink-subtle",
          "transition-colors duration-fast ease-spatial focus:outline-none",
          "disabled:cursor-not-allowed disabled:opacity-60",
          error
            ? "border-state-danger/70 focus:border-state-danger focus:ring-2 focus:ring-state-danger/30"
            : "border-field hover:border-ink-muted/60 focus:border-accent-soft focus:ring-2 focus:ring-accent-soft/30",
          resizeClass,
          className
        )}
        {...props}
      />

      {error ? (
        <p id={errorId} className="mt-1.5 text-label text-state-danger">
          {error}
        </p>
      ) : hint ? (
        <p id={hintId} className="mt-1.5 text-label text-ink-subtle">
          {hint}
        </p>
      ) : null}
    </div>
  );
});

export default Textarea;
