import { useEffect, useRef } from "react";

/**
 * Shared behaviour for Modal and Drawer.
 *
 * Kept in one place so both overlays get the same accessibility contract:
 *   - Escape closes
 *   - Tab is trapped inside the panel
 *   - focus moves in on open and returns to the trigger on close
 *   - the page behind does not scroll
 */

const FOCUSABLE = [
  "a[href]",
  "button:not([disabled])",
  "input:not([disabled])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  '[tabindex]:not([tabindex="-1"])',
].join(",");

/** Call `handler` when Escape is pressed while `active`. */
export function useEscapeKey(handler, active = true) {
  useEffect(() => {
    if (!active || typeof handler !== "function") return undefined;

    const onKeyDown = (event) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        handler(event);
      }
    };

    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [handler, active]);
}

/** Freeze background scrolling while an overlay is open. */
export function useScrollLock(active = true) {
  useEffect(() => {
    if (!active) return undefined;

    const { overflow, paddingRight } = document.body.style;
    const scrollbar = window.innerWidth - document.documentElement.clientWidth;

    document.body.style.overflow = "hidden";
    if (scrollbar > 0) document.body.style.paddingRight = `${scrollbar}px`;

    return () => {
      document.body.style.overflow = overflow;
      document.body.style.paddingRight = paddingRight;
    };
  }, [active]);
}

/**
 * Move focus into the panel on open, cycle Tab within it, and restore focus
 * to whatever was focused before the overlay opened.
 */
export function useFocusTrap(ref, active = true, initialFocusRef) {
  const previouslyFocused = useRef(null);

  useEffect(() => {
    if (!active) return undefined;

    previouslyFocused.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const node = ref.current;
    if (!node) return undefined;

    const focusables = () => Array.from(node.querySelectorAll(FOCUSABLE));
    const initial =
      initialFocusRef?.current ||
      focusables()[0] ||
      node;

    // Defer so the panel exists with its final layout before focus moves.
    const raf = requestAnimationFrame(() => {
      if (initial instanceof HTMLElement) initial.focus({ preventScroll: true });
    });

    const onKeyDown = (event) => {
      if (event.key !== "Tab") return;

      const items = focusables();
      if (items.length === 0) {
        event.preventDefault();
        return;
      }

      const first = items[0];
      const last = items[items.length - 1];
      const activeEl = document.activeElement;

      if (event.shiftKey && (activeEl === first || !node.contains(activeEl))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && activeEl === last) {
        event.preventDefault();
        first.focus();
      }
    };

    node.addEventListener("keydown", onKeyDown);

    return () => {
      cancelAnimationFrame(raf);
      node.removeEventListener("keydown", onKeyDown);
      const restore = previouslyFocused.current;
      if (restore && document.contains(restore)) restore.focus({ preventScroll: true });
    };
  }, [ref, active, initialFocusRef]);
}

/** True when the OS asks for reduced motion. */
export function usePrefersReducedMotion() {
  const query = "(prefers-reduced-motion: reduce)";
  const get = () =>
    typeof window !== "undefined" && window.matchMedia
      ? window.matchMedia(query).matches
      : false;

  const ref = useRef(get());
  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return undefined;
    const mql = window.matchMedia(query);
    const onChange = (event) => {
      ref.current = event.matches;
    };
    mql.addEventListener("change", onChange);
    return () => mql.removeEventListener("change", onChange);
  }, []);

  return ref.current;
}
