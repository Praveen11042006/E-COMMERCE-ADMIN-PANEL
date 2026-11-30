import { useCallback, useEffect, useMemo, useState } from "react";
import { CartContext } from "./cartContext";
import {
  CART_SCHEMA_VERSION,
  CART_STORAGE_KEY,
  MAX_CART_QUANTITY,
  clearStoredCart,
  readCart,
  writeCart,
} from "./cartStorage";

/**
 * Clamps to [1, stock] and never above the absolute per-line cap, so no code
 * path (including increment without stock data) can exceed what storage keeps.
 */
const clampQuantity = (quantity, stockQuantity) => {
  const stock = Number.isFinite(Number(stockQuantity))
    ? Number(stockQuantity)
    : Infinity;
  return Math.min(Math.max(1, quantity), Math.min(stock, MAX_CART_QUANTITY));
};

/**
 * CartProvider — the single source of truth for the shopping cart.
 *
 * The cart lives in React state (hydrated once from localStorage) and every
 * mutation is written back through `cartStorage`. StoreShell and the checkout
 * consume the same context, so a badge and the order summary can never disagree.
 *
 * Only `{productId, quantity}` is stored. Prices, names and totals are always
 * read from the API responses that the consuming page already fetches.
 */
export default function CartProvider({ children, storage }) {
  const [items, setItems] = useState(() => readCart(storage).items);

  // Persist on every change (including the initial normalisation of a corrupt
  // or outdated payload). An empty cart removes the key entirely, so nothing
  // is left behind after logout or a completed order.
  useEffect(() => {
    if (items.length === 0) {
      clearStoredCart(storage);
      return;
    }
    writeCart({ version: CART_SCHEMA_VERSION, items }, storage);
  }, [items, storage]);

  // Keep other tabs of the same origin in sync — without this, two open tabs
  // would each hold their own copy and the badge would drift.
  useEffect(() => {
    const handleStorage = (event) => {
      if (!event || !event.key || event.key === CART_STORAGE_KEY) {
        setItems(readCart(storage).items);
      }
    };
    if (typeof window === "undefined") return undefined;
    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, [storage]);

  /**
   * Adds a product line. Mirrors the historical checkout behaviour: a product
   * that is already in the cart is reported, not incremented.
   * @returns {"added"|"exists"|"out-of-stock"|"invalid"}
   */
  const addItem = useCallback(
    (product, quantity = 1) => {
      const productId = Number(product?.id);
      const stock = Number(product?.stockQuantity);
      if (!Number.isInteger(productId) || productId <= 0) return "invalid";
      if (!Number.isFinite(stock) || stock <= 0) return "out-of-stock";

      // Checked against current state so the caller can branch on the result
      // synchronously (a state updater runs too late to return a value).
      if (items.some((item) => item.productId === productId)) return "exists";

      const nextQuantity = clampQuantity(Number(quantity) || 1, stock);
      setItems((prev) =>
        prev.some((item) => item.productId === productId)
          ? prev
          : [...prev, { productId, quantity: nextQuantity }]
      );
      return "added";
    },
    [items]
  );

  const increment = useCallback((productId, stockQuantity) => {
    setItems((prev) =>
      prev.map((item) =>
        item.productId === productId
          ? { ...item, quantity: clampQuantity(item.quantity + 1, stockQuantity) }
          : item
      )
    );
  }, []);

  const decrement = useCallback((productId) => {
    setItems((prev) =>
      prev.map((item) =>
        item.productId === productId
          ? { ...item, quantity: Math.max(1, item.quantity - 1) }
          : item
      )
    );
  }, []);

  /**
   * Sets an explicit quantity. Validates before mutating so the caller can show
   * the same messages the checkout always used.
   *
   * Stock is still validated first (an over-stock request fails exactly as
   * before); a request above the absolute cap but within stock is clamped to
   * 999 rather than silently stored in a value storage would reject.
   * @returns {{ok: boolean, reason?: "invalid"|"min"|"stock", max?: number, quantity?: number}}
   */
  const setQuantity = useCallback((productId, quantity, stockQuantity) => {
    const parsed = Number.parseInt(quantity, 10);
    if (!Number.isFinite(parsed)) return { ok: false, reason: "invalid" };
    if (parsed < 1) return { ok: false, reason: "min" };

    const stock = Number.isFinite(Number(stockQuantity)) ? Number(stockQuantity) : Infinity;
    if (parsed > stock) return { ok: false, reason: "stock", max: stock };

    const capped = Math.min(parsed, MAX_CART_QUANTITY);
    setItems((prev) =>
      prev.map((item) =>
        item.productId === productId ? { ...item, quantity: capped } : item
      )
    );
    return { ok: true, quantity: capped };
  }, []);

  const removeItem = useCallback((productId) => {
    setItems((prev) => prev.filter((item) => item.productId !== productId));
  }, []);

  const clearCart = useCallback(() => {
    setItems([]);
    clearStoredCart(storage);
  }, [storage]);

  const hasItem = useCallback(
    (productId) => items.some((item) => item.productId === productId),
    [items]
  );

  const quantityOf = useCallback(
    (productId) => items.find((item) => item.productId === productId)?.quantity || 0,
    [items]
  );

  const totalQuantity = useMemo(
    () => items.reduce((sum, item) => sum + item.quantity, 0),
    [items]
  );

  const value = useMemo(
    () => ({
      items,
      totalQuantity,
      addItem,
      increment,
      decrement,
      setQuantity,
      removeItem,
      clearCart,
      hasItem,
      quantityOf,
    }),
    [
      items,
      totalQuantity,
      addItem,
      increment,
      decrement,
      setQuantity,
      removeItem,
      clearCart,
      hasItem,
      quantityOf,
    ]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}
