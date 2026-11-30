import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "../lib/cn";

/**
 * Pagination — 1-based page control.
 *
 * The current page is exposed with aria-current="page"; every button carries a
 * descriptive label. Renders nothing when there is a single page.
 *
 * <Pagination page={2} totalPages={9} onChange={setPage} />
 */

const ELLIPSIS = "…";

function buildPages(page, totalPages, siblings) {
  const totalSlots = siblings * 2 + 5;
  if (totalPages <= totalSlots) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }

  const left = Math.max(page - siblings, 1);
  const right = Math.min(page + siblings, totalPages);
  const showLeftDots = left > 2;
  const showRightDots = right < totalPages - 1;

  if (!showLeftDots && showRightDots) {
    const head = Array.from({ length: 3 + siblings * 2 }, (_, i) => i + 1);
    return [...head, ELLIPSIS, totalPages];
  }

  if (showLeftDots && !showRightDots) {
    const tail = Array.from(
      { length: 3 + siblings * 2 },
      (_, i) => totalPages - (3 + siblings * 2) + i + 1
    );
    return [1, ELLIPSIS, ...tail];
  }

  return [1, ELLIPSIS, ...Array.from({ length: right - left + 1 }, (_, i) => left + i), ELLIPSIS, totalPages];
}

export default function Pagination({
  page = 1,
  totalPages = 1,
  onChange,
  siblings = 1,
  showSummary = true,
  totalItems,
  pageSize,
  className,
}) {
  if (!totalPages || totalPages <= 1) return null;

  const items = buildPages(page, totalPages, siblings);
  const go = (next) => {
    const target = Math.min(Math.max(next, 1), totalPages);
    if (target !== page) onChange?.(target);
  };

  const btnBase =
    "inline-flex h-9 min-w-9 items-center justify-center rounded-field px-2 text-label " +
    "transition-colors duration-fast ease-spatial focus-visible:outline-none " +
    "focus-visible:ring-2 focus-visible:ring-accent-soft focus-visible:ring-offset-2 " +
    "focus-visible:ring-offset-surface-1 disabled:cursor-not-allowed disabled:opacity-40";

  return (
    <nav
      aria-label="Pagination"
      className={cn(
        "flex flex-wrap items-center justify-between gap-3",
        className
      )}
    >
      {showSummary && (
        <p className="text-label text-ink-muted">
          {typeof totalItems === "number" && pageSize
            ? `Page ${page} of ${totalPages} · ${totalItems} total`
            : `Page ${page} of ${totalPages}`}
        </p>
      )}

      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => go(page - 1)}
          disabled={page <= 1}
          aria-label="Previous page"
          className={cn(btnBase, "text-ink-muted hover:bg-white/5 hover:text-ink")}
        >
          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
        </button>

        {items.map((item, index) =>
          item === ELLIPSIS ? (
            <span
              key={`dots-${index}`}
              aria-hidden="true"
              className="px-1 text-label text-ink-subtle"
            >
              {ELLIPSIS}
            </span>
          ) : (
            <button
              key={item}
              type="button"
              onClick={() => go(item)}
              aria-label={`Go to page ${item}`}
              aria-current={item === page ? "page" : undefined}
              className={cn(
                btnBase,
                item === page
                  ? "bg-accent text-white shadow-panel"
                  : "text-ink-muted hover:bg-white/5 hover:text-ink"
              )}
            >
              {item}
            </button>
          )
        )}

        <button
          type="button"
          onClick={() => go(page + 1)}
          disabled={page >= totalPages}
          aria-label="Next page"
          className={cn(btnBase, "text-ink-muted hover:bg-white/5 hover:text-ink")}
        >
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </nav>
  );
}
