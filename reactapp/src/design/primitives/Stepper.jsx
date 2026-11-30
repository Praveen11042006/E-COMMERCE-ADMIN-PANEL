import { Check } from "lucide-react";
import { cn } from "../lib/cn";

/**
 * Stepper — progress through an ordered flow (checkout, onboarding, wizard).
 *
 * Accessible as an ordered list; the active step carries aria-current="step"
 * and completed steps keep their text label, so progress is never conveyed by
 * colour alone.
 *
 * <Stepper steps={["Cart", "Details", "Payment", "Done"]} current={2} />
 * <Stepper steps={[{id, label, description}]} current={1} orientation="vertical" />
 */
export default function Stepper({
  steps = [],
  current = 0,
  orientation = "horizontal",
  onStepClick,
  className,
}) {
  const isVertical = orientation === "vertical";

  return (
    <ol
      className={cn(
        "flex list-none gap-4 p-0",
        isVertical ? "flex-col" : "flex-row flex-wrap items-center",
        className
      )}
    >
      {steps.map((rawStep, index) => {
        const step = typeof rawStep === "string" ? { label: rawStep } : rawStep;
        const isComplete = index < current;
        const isCurrent = index === current;
        const clickable = Boolean(onStepClick) && index <= current;

        return (
          <li
            key={step.id ?? step.label ?? index}
            className={cn("flex items-center gap-3", isVertical && "items-start")}
          >
            <span
              aria-hidden="true"
              className={cn(
                "flex h-8 w-8 shrink-0 items-center justify-center rounded-pill text-label font-semibold",
                isComplete && "bg-state-success/20 text-state-success",
                isCurrent && "bg-accent text-white shadow-panel",
                !isComplete && !isCurrent && "bg-white/[0.06] text-ink-subtle"
              )}
            >
              {isComplete ? <Check className="h-4 w-4" /> : index + 1}
            </span>

            <span className="min-w-0">
              {/* Only future/visited steps are buttons. A non-interactive step
                  stays readable text instead of a disabled control, which would
                  be skipped by keyboard and screen-reader users. */}
              {clickable ? (
                <button
                  type="button"
                  onClick={() => onStepClick(index)}
                  aria-current={isCurrent ? "step" : undefined}
                  className={cn(
                    "rounded-field text-left text-label font-medium hover:text-ink",
                    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-soft",
                    isCurrent ? "text-ink" : "text-ink-muted"
                  )}
                >
                  {step.label}
                </button>
              ) : (
                <span
                  aria-current={isCurrent ? "step" : undefined}
                  className={cn(
                    "block text-label font-medium",
                    isCurrent ? "text-ink" : "text-ink-muted"
                  )}
                >
                  {step.label}
                </span>
              )}
              {step.description && (
                <span className="mt-0.5 block text-caption text-ink-subtle">
                  {step.description}
                </span>
              )}
            </span>

            {!isVertical && index < steps.length - 1 && (
              <span
                aria-hidden="true"
                className={cn(
                  "hidden h-px w-10 sm:block",
                  isComplete ? "bg-state-success/40" : "bg-white/10"
                )}
              />
            )}
          </li>
        );
      })}
    </ol>
  );
}
