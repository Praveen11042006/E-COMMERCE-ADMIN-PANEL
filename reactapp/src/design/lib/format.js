/**
 * format — shared currency, number and date formatting.
 *
 * Behaviour mirrors the implementations already used inside the pages, so
 * migrating a page to these helpers does not change what it renders:
 *
 *   formatCurrency  ≈ ProductList / CreateOrder / PlaceOrder
 *                     (Intl "currency" INR, 0 decimals by default)
 *   formatINR       ≈ Insights / UserProductList  ("₹" + en-IN number)
 *   formatNumber    ≈ toLocaleString("en-IN") usages
 *   formatDate      ≈ UserOrderItem  (medium date + short time, "—" when empty)
 *   formatShortDate ≈ CouponList formatExpiry (dd MMM yyyy, "No expiry")
 *
 * All amounts in this project are INR, including the Analytics dashboard which
 * currently prints "$" — that is a known bug to be fixed during the redesign.
 */

const DEFAULT_LOCALE = "en-IN";

/** INVALID / missing values render as ₹0 instead of "₹NaN". */
const toFiniteNumber = (value) => {
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : 0;
};

/**
 * Currency via Intl, matching the existing page implementations.
 * @param {number|string} amount
 * @param {{minimumFractionDigits?: number, maximumFractionDigits?: number, locale?: string}} [options]
 */
export function formatCurrency(amount, options = {}) {
  const {
    minimumFractionDigits = 0,
    maximumFractionDigits = 0,
    locale = DEFAULT_LOCALE,
  } = options;

  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: "INR",
    minimumFractionDigits,
    maximumFractionDigits,
  }).format(toFiniteNumber(amount));
}

/**
 * Compact rupee label used by the storefront and Insights: "₹1,234.56".
 * Matches `const inr = (n) => \`₹${Number(n || 0).toLocaleString(...)}\``.
 */
export function formatINR(amount, { maximumFractionDigits = 2 } = {}) {
  const n = toFiniteNumber(amount);
  return `₹${n.toLocaleString(DEFAULT_LOCALE, { maximumFractionDigits })}`;
}

/** Plain grouped number, e.g. 1,234.5 */
export function formatNumber(value, { maximumFractionDigits = 2 } = {}) {
  return toFiniteNumber(value).toLocaleString(DEFAULT_LOCALE, {
    maximumFractionDigits,
  });
}

/**
 * Date + time, e.g. "29 Nov 2026, 1:05 pm".
 * Missing value → "—"; unparseable value → the original string (never "Invalid Date").
 */
export function formatDate(value, locale = DEFAULT_LOCALE) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleString(locale, { dateStyle: "medium", timeStyle: "short" });
}

/** Date only, e.g. "29 Nov 2026". Null/undefined → fallback ("No expiry"). */
export function formatShortDate(value, fallback = "No expiry") {
  if (!value) return fallback;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}
