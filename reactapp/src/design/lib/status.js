/**
 * status — one mapping from domain status → visual tone.
 *
 * Two class vocabularies exist because the app has two surfaces today:
 *   light  — admin pages (bg-*-100 / text-*-800), matching ProductList,
 *            OrderList.getStatusBadge and OrderDetails
 *   dark   — customer dashboard (bg-*-500/15 / text-*-400 / ring-*-500/40),
 *            matching UserOrderItem's STATUS_STYLES and PAYMENT_STYLES
 *
 * Tones are semantic, so a status string never carries colours itself.
 * This module is additive: no page imports it yet.
 */

/** @typedef {"success"|"warning"|"danger"|"info"|"progress"|"neutral"} Tone */

export const TONES = Object.freeze({
  SUCCESS: "success",
  WARNING: "warning",
  DANGER: "danger",
  INFO: "info",
  PROGRESS: "progress",
  NEUTRAL: "neutral",
});

/** Order lifecycle (backend OrderStatus enum). */
export const ORDER_STATUS_TONES = Object.freeze({
  PENDING: TONES.WARNING,
  PROCESSING: TONES.PROGRESS,
  SHIPPED: TONES.INFO,
  DELIVERED: TONES.SUCCESS,
  CANCELLED: TONES.DANGER,
});

/** Stored payment status values. */
export const PAYMENT_STATUS_TONES = Object.freeze({
  PENDING: TONES.WARNING,
  SUCCESS: TONES.SUCCESS,
  FAILED: TONES.DANGER,
});

/** Stock / demand labels produced by the ML insight endpoints. */
export const STOCK_STATUS_TONES = Object.freeze({
  Critical: TONES.DANGER,
  "Reorder Recommended": TONES.WARNING,
  "Low Stock": TONES.WARNING,
  "Healthy Stock": TONES.SUCCESS,
});

/** Risk triage labels. */
export const RISK_STATUS_TONES = Object.freeze({
  HIGH: TONES.DANGER,
  MEDIUM: TONES.WARNING,
  LOW: TONES.SUCCESS,
});

const CLASS_MAP = {
  light: {
    success: "bg-green-100 text-green-800",
    warning: "bg-yellow-100 text-yellow-800",
    danger: "bg-red-100 text-red-800",
    info: "bg-blue-100 text-blue-800",
    progress: "bg-indigo-100 text-indigo-800",
    neutral: "bg-gray-100 text-gray-800",
  },
  dark: {
    success: "bg-green-500/15 text-green-400 ring-1 ring-green-500/40",
    warning: "bg-yellow-500/15 text-yellow-400 ring-1 ring-yellow-500/40",
    danger: "bg-red-500/15 text-red-400 ring-1 ring-red-500/40",
    info: "bg-blue-500/15 text-blue-400 ring-1 ring-blue-500/40",
    progress: "bg-indigo-500/15 text-indigo-400 ring-1 ring-indigo-500/40",
    neutral: "bg-slate-500/15 text-slate-300 ring-1 ring-slate-500/40",
  },
};

/**
 * Resolve a status string to a tone, falling back to neutral.
 * @param {Record<string, string>} map
 * @param {string|undefined|null} status
 * @returns {Tone}
 */
export function toneFor(map, status) {
  if (!status) return TONES.NEUTRAL;
  return map[status] || map[String(status).toUpperCase()] || TONES.NEUTRAL;
}

/**
 * Tone → Tailwind classes for a given surface.
 * @param {Tone} tone
 * @param {"light"|"dark"} surface
 */
export function toneClasses(tone, surface = "light") {
  const palette = CLASS_MAP[surface] || CLASS_MAP.light;
  return palette[tone] || palette.neutral;
}

/** Convenience: status string → classes in one call. */
export function statusClasses(map, status, surface = "light") {
  return toneClasses(toneFor(map, status), surface);
}
