/**
 * cartStorage — the ONLY place that reads or writes the persisted cart.
 *
 * Deliberately minimal on purpose: the stored payload contains nothing but a
 * schema version and `{productId, quantity}` pairs.
 *
 * NEVER persist prices, names, totals, discounts, payment data or credentials
 * here — a browser-local cart is user-editable, so every money value must be
 * re-derived from the API (the backend recomputes totals and stock at checkout).
 */

export const CART_STORAGE_KEY = "shopeasy.cart.v1";
export const CART_SCHEMA_VERSION = 1;

/** Upper bounds keep a tampered payload from becoming an unbounded render. */
const MAX_LINES = 100;
/** Absolute per-line cap; the provider clamps to the same value in memory. */
export const MAX_CART_QUANTITY = 999;

export const emptyCart = () => ({ version: CART_SCHEMA_VERSION, items: [] });

const isPositiveInt = (value) => Number.isInteger(value) && value > 0;

/**
 * Coerces arbitrary input into a valid cart.
 * Anything unreadable (wrong version, wrong shape, bad ids/quantities) is dropped
 * rather than trusted. Duplicate product lines are merged.
 */
export function sanitizeCart(raw) {
  if (!raw || typeof raw !== "object" || raw.version !== CART_SCHEMA_VERSION) {
    return emptyCart();
  }
  if (!Array.isArray(raw.items)) return emptyCart();

  const merged = new Map();
  for (const entry of raw.items) {
    if (!entry || typeof entry !== "object") continue;

    const productId = Number(entry.productId);
    const quantity = Number(entry.quantity);
    if (!isPositiveInt(productId) || !isPositiveInt(quantity)) continue;

    const capped = Math.min(quantity, MAX_CART_QUANTITY);
    const previous = merged.get(productId) || 0;
    merged.set(productId, Math.min(previous + capped, MAX_CART_QUANTITY));
    if (merged.size >= MAX_LINES) break;
  }

  return {
    version: CART_SCHEMA_VERSION,
    items: Array.from(merged, ([productId, quantity]) => ({ productId, quantity })),
  };
}

function resolveStorage(storage) {
  if (storage) return storage;
  try {
    return typeof window !== "undefined" ? window.localStorage : null;
  } catch {
    // Storage can throw when disabled by the browser (private mode / policy).
    return null;
  }
}

/**
 * Reads and repairs the cart. Corrupt JSON or an outdated version is discarded
 * and the bad key removed, so a broken payload can never block the storefront.
 */
export function readCart(storage) {
  const store = resolveStorage(storage);
  if (!store) return emptyCart();

  let raw;
  try {
    raw = store.getItem(CART_STORAGE_KEY);
  } catch {
    return emptyCart();
  }
  if (!raw) return emptyCart();

  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    removeKey(store);
    return emptyCart();
  }

  const clean = sanitizeCart(parsed);
  const isOutdated = parsed && parsed.version !== undefined && parsed.version !== CART_SCHEMA_VERSION;
  const isCorrupt = !parsed || typeof parsed !== "object" || !Array.isArray(parsed.items);
  if (isOutdated || isCorrupt) removeKey(store);

  return clean;
}

/** Persists a sanitized cart. Failures (quota, disabled storage) are non-fatal. */
export function writeCart(cart, storage) {
  const store = resolveStorage(storage);
  if (!store) return emptyCart();

  const clean = sanitizeCart(cart);
  try {
    store.setItem(CART_STORAGE_KEY, JSON.stringify(clean));
  } catch {
    // A full or unavailable storage must never break the checkout.
  }
  return clean;
}

/** Removes the persisted cart (logout, successful order, account switch). */
export function clearStoredCart(storage) {
  const store = resolveStorage(storage);
  if (!store) return;
  removeKey(store);
}

function removeKey(store) {
  try {
    store.removeItem(CART_STORAGE_KEY);
  } catch {
    // Ignore: nothing else can be done about an unavailable storage.
  }
}
