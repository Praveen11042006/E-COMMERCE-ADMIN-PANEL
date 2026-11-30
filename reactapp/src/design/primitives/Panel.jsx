import { cn } from "../lib/cn";
import Surface from "./Surface";

/**
 * Panel — a page-level container (elevation 1) with an optional header,
 * body and footer. Larger and flatter than a Card; used for sections such as
 * "Order details" or "Recommended for you".
 */
export default function Panel({
  title,
  description,
  actions,
  footer,
  eyebrow,
  glass = false,
  padded = true,
  radius = "panel",
  headingLevel = 2,
  titleId,
  className,
  bodyClassName,
  children,
  ...props
}) {
  const Heading = `h${Math.min(Math.max(headingLevel, 2), 6)}`;
  const hasHeader = Boolean(title || description || actions || eyebrow);

  return (
    <Surface
      glass={glass}
      elevation={1}
      radius={radius}
      className={cn("overflow-hidden", className)}
      {...props}
    >
      {hasHeader && (
        <div
          className={cn(
            "flex flex-wrap items-start justify-between gap-3 border-b border-white/[0.06]",
            padded ? "px-5 py-4" : "px-5 py-4"
          )}
        >
          <div className="min-w-0">
            {eyebrow && (
              <p className="text-caption font-semibold uppercase text-accent-soft">
                {eyebrow}
              </p>
            )}
            {title && (
              <Heading
                id={titleId}
                className="text-h3 font-semibold text-ink truncate"
              >
                {title}
              </Heading>
            )}
            {description && (
              <p className="mt-1 text-label text-ink-muted">{description}</p>
            )}
          </div>
          {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
        </div>
      )}

      <div className={cn(padded && "p-5", bodyClassName)}>{children}</div>

      {footer && (
        <div className="border-t border-white/[0.06] px-5 py-3">{footer}</div>
      )}
    </Surface>
  );
}
