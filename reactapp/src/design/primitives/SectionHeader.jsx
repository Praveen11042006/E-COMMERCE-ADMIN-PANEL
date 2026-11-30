import { cn } from "../lib/cn";

/**
 * SectionHeader — page or section heading with optional eyebrow, description
 * and right-aligned actions. Renders real heading elements so the document
 * outline stays meaningful; `level` controls which one.
 */
export default function SectionHeader({
  title,
  description,
  eyebrow,
  actions,
  level = 2,
  className,
  titleClassName,
  ...props
}) {
  const Heading = `h${Math.min(Math.max(level, 1), 6)}`;
  const sizeClass = level <= 1 ? "text-h1" : level === 2 ? "text-h2" : "text-h3";

  return (
    <div
      className={cn(
        "flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between",
        className
      )}
      {...props}
    >
      <div className="min-w-0">
        {eyebrow && (
          <p className="mb-1 text-caption font-semibold uppercase text-accent-soft">
            {eyebrow}
          </p>
        )}
        <Heading className={cn(sizeClass, "font-semibold text-ink", titleClassName)}>
          {title}
        </Heading>
        {description && (
          <p className="mt-1.5 max-w-2xl text-label text-ink-muted">{description}</p>
        )}
      </div>

      {actions && (
        <div className="flex flex-wrap items-center gap-2">{actions}</div>
      )}
    </div>
  );
}
