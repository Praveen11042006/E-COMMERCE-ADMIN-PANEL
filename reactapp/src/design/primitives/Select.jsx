import { forwardRef, useId } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "../lib/cn";

/**
 * Select — native <select> with a styled shell.
 *
 * The native control is kept on purpose: it gives correct keyboard, screen
 * reader and mobile behaviour for free. Options are passed as children.
 */
const Select = forwardRef(function Select(
  {
    label,
    hint,
    error,
    id,
    required = false,
    placeholder,
    options,
    children,
    className,
    containerClassName,
    ...props
  },
  ref
) {
  const autoId = useId();
  const selectId = id || `select-${autoId}`;
  const hintId = `${selectId}-hint`;
  const errorId = `${selectId}-error`;
  const describedBy = error ? errorId : hint ? hintId : undefined;

  return (
    <div className={cn("w-full", containerClassName)}>
      {label && (
        <label
          htmlFor={selectId}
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

      <div className="relative">
        <select
          ref={ref}
          id={selectId}
          required={required}
          aria-invalid={error ? "true" : undefined}
          aria-describedby={describedBy}
          className={cn(
            "w-full appearance-none rounded-field border bg-surface-inset/80 px-3 py-2.5 pr-10",
            "text-body text-ink transition-colors duration-fast ease-spatial",
            "focus:outline-none disabled:cursor-not-allowed disabled:opacity-60",
            error
              ? "border-state-danger/70 focus:border-state-danger focus:ring-2 focus:ring-state-danger/30"
              : "border-field hover:border-ink-muted/60 focus:border-accent-soft focus:ring-2 focus:ring-accent-soft/30",
            className
          )}
          {...props}
        >
          {placeholder && (
            <option value="" disabled>
              {placeholder}
            </option>
          )}
          {options
            ? options.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))
            : children}
        </select>
        <ChevronDown
          aria-hidden="true"
          className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-subtle"
        />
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

export default Select;
