import { forwardRef, useId } from "react";
import { cn } from "../lib/cn";

/**
 * Input — labelled text field.
 *
 * Accessibility contract:
 *   - `label` is required and wired with htmlFor/id (useId when no id is given)
 *   - errors set aria-invalid and are referenced by aria-describedby
 *   - hints are announced through the same description channel
 */

const FIELD_BASE =
  "w-full rounded-field bg-surface-inset/80 text-body text-ink placeholder:text-ink-subtle " +
  "border transition-colors duration-fast ease-spatial " +
  "focus:outline-none disabled:cursor-not-allowed disabled:opacity-60";

const Input = forwardRef(function Input(
  {
    label,
    hint,
    error,
    id,
    required = false,
    leadingIcon,
    trailingSlot,
    className,
    containerClassName,
    ...props
  },
  ref
) {
  const autoId = useId();
  const inputId = id || `input-${autoId}`;
  const hintId = `${inputId}-hint`;
  const errorId = `${inputId}-error`;
  const describedBy = error ? errorId : hint ? hintId : undefined;

  return (
    <div className={cn("w-full", containerClassName)}>
      <label
        htmlFor={inputId}
        className="mb-1.5 block text-label font-medium text-ink-muted"
      >
        {label}
        {required && (
          <span className="ml-1 text-state-danger" aria-hidden="true">
            *
          </span>
        )}
      </label>

      <div className="relative">
        {leadingIcon && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-subtle"
          >
            {leadingIcon}
          </span>
        )}
        <input
          ref={ref}
          id={inputId}
          required={required}
          aria-invalid={error ? "true" : undefined}
          aria-describedby={describedBy}
          className={cn(
            FIELD_BASE,
            "px-3 py-2.5",
            leadingIcon && "pl-10",
            trailingSlot && "pr-11",
            error
              ? "border-state-danger/70 focus:border-state-danger focus:ring-2 focus:ring-state-danger/30"
              : "border-field hover:border-ink-muted/60 focus:border-accent-soft focus:ring-2 focus:ring-accent-soft/30",
            className
          )}
          {...props}
        />
        {trailingSlot && (
          <span className="absolute right-2 top-1/2 -translate-y-1/2">
            {trailingSlot}
          </span>
        )}
      </div>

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

export default Input;
