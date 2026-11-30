import { useId, useRef } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { cn } from "../lib/cn";
import IconButton from "./IconButton";
import { useEscapeKey, useFocusTrap, useScrollLock } from "./useOverlay";

/**
 * Drawer — edge-anchored panel for filters, navigation and forms.
 *
 * Same accessibility contract as Modal: Escape, focus trap, focus restore,
 * scroll lock, role="dialog". Sliding is a transform-only transition and is
 * skipped when the user prefers reduced motion.
 */

const WIDTHS = {
  sm: "max-w-xs",
  md: "max-w-md",
  lg: "max-w-xl",
};

const SIDES = {
  right: "right-0 top-0 h-full border-l",
  left: "left-0 top-0 h-full border-r",
};

const ENTER = {
  right: "motion-safe:animate-drawer-in-right motion-reduce:animate-none",
  left: "motion-safe:animate-drawer-in-left motion-reduce:animate-none",
};

export default function Drawer({
  open,
  onClose,
  title,
  description,
  ariaLabel,
  children,
  footer,
  side = "right",
  width = "md",
  closeOnBackdrop = true,
  closeOnEscape = true,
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
    <div className="fixed inset-0 z-modal">
      <div
        aria-hidden="true"
        onClick={closeOnBackdrop ? onClose : undefined}
        className="absolute inset-0 bg-surface-0/70 backdrop-blur-sm"
      />

      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        aria-label={title ? undefined : ariaLabel || "Panel"}
        aria-describedby={description ? descId : undefined}
        className={cn(
          "absolute flex w-full flex-col border-white/10 bg-surface-2 shadow-lift",
          SIDES[side] || SIDES.right,
          WIDTHS[width] || WIDTHS.md,
          ENTER[side] || ENTER.right,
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
          <IconButton label="Close panel" size="sm" onClick={onClose}>
            <X />
          </IconButton>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 text-body text-ink-muted">
          {children}
        </div>

        {footer && (
          <div className="flex items-center justify-end gap-2 border-t border-white/[0.06] bg-surface-1/60 px-5 py-3">
            {footer}
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}
