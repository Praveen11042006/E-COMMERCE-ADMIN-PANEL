/**
 * Shared UI primitives (Phase 21, Step 1).
 *
 * Both the admin and customer surfaces compose these instead of hand-rolling
 * markup. Import from the barrel:
 *
 *   import { Button, Card, Modal } from "../design/primitives";
 */

export { default as Button } from "./Button";
export { default as IconButton } from "./IconButton";
export { default as Surface } from "./Surface";
export { default as Card } from "./Card";
export { default as Panel } from "./Panel";
export { default as Input } from "./Input";
export { default as Select } from "./Select";
export { default as Textarea } from "./Textarea";
export { default as Badge } from "./Badge";
export { default as StatusPill } from "./StatusPill";
export { default as Spinner } from "./Spinner";
export { default as Skeleton } from "./Skeleton";
export { default as EmptyState } from "./EmptyState";
export { default as ErrorState } from "./ErrorState";
export { default as SectionHeader } from "./SectionHeader";
export { default as Modal } from "./Modal";
export { default as Drawer } from "./Drawer";
export { default as Pagination } from "./Pagination";
export { default as Stepper } from "./Stepper";

export {
  useEscapeKey,
  useFocusTrap,
  useScrollLock,
  usePrefersReducedMotion,
} from "./useOverlay";
