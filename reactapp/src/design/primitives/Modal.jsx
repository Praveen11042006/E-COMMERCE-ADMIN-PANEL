import { useId, useRef } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { cn } from "../lib/cn";
import IconButton from "./IconButton";
import { useEscapeKey, useFocusTrap, useScrollLock } from "./useOverlay";

/**
 * Modal — centred dialog on a dimmed, blurred backdrop.
 *
 * Behaviour:
 *   - Escape and backdrop click close (both can be disabled)
 *   - Tab is trapped inside the dialog; focus returns to the trigger on close
 *   - background scroll is locked while open
 *   - role="dialog" + aria-modal + aria-labelledby (title) / aria-label
 *   - enters with a short fade+rise, skipped under prefers-reduced-motion
 */

const SIZES = {
  sm: "max-w-sm",
  md: "max-w-lg",
  lg: "max-w-2xl",
  xl: "max-w-4xl",
};

export default function Modal({
  open,
  onClose,
  title,
  description,
  ariaLabel,
  children,
  footer,
  size = "md",
  closeOnBackdrop = true,
  closeOnEscape = true,
  showClose = true,
  className,
}) {
  const panelRef = useRef(null);
  const titleId = useId();
  const descId = useId();

  useEscapeKey(onClose, open && closeOnEscape);
  useScrollLock(open);
  useFocusTrap(panelRef, open);

  if (!open) return null;

  return createPortal(
    <div className="fixed inset-0 z-modal flex items-center justify-center p-4">
      <div
        aria-hidden="true"
        onClick={closeOnBackdrop ? onClose : undefined}
        className="absolute inset-0 bg-surface-0/80 backdrop-blur-sm"
      />

      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        aria-label={title ? undefined : ariaLabel || "Dialog"}
        aria-describedby={description ? descId : undefined}
        className={cn(
          "relative w-full overflow-hidden rounded-panel border border-white/10 bg-surface-2 shadow-lift",
          "animate-float-in motion-reduce:animate-none",
          SIZES[size] || SIZES.md,
          className
        )}
      >
        <div className="flex items-start justify-between gap-4 border-b border-white/[0.06] px-5 py-4">
          <div className="min-w-0">
            {title && (
              <h2 id={titleId} className="text-h3 font-semibold text-ink">
                {title}
              </h2>
            )}
            {description && (
              <p id={descId} className="mt-1 text-label text-ink-muted">
                {description}
              </p>
            )}
          </div>
          {showClose && (
            <IconButton label="Close dialog" size="sm" onClick={onClose}>
              <X />
            </IconButton>
          )}
        </div>

        <div className="max-h-[70vh] overflow-y-auto px-5 py-4 text-body text-ink-muted">
          {children}
        </div>

        {footer && (
          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-white/[0.06] bg-surface-1/60 px-5 py-3">
            {footer}
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}
