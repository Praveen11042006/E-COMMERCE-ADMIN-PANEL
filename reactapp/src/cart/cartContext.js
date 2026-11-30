import { createContext, useContext } from "react";

/**
 * The cart context object plus its consumer hook.
 *
 * Kept in a component-free module so the provider file only exports a component
 * (React Fast Refresh requirement) and so tests can import `useCart` directly.
 */
export const CartContext = createContext(null);

/** No-op fallback: a component rendered outside the provider must not crash. */
const EMPTY_CART_API = Object.freeze({
  items: [],
  totalQuantity: 0,
  addItem: () => "unavailable",
  increment: () => {},
  decrement: () => {},
  setQuantity: () => ({ ok: false, reason: "unavailable" }),
  removeItem: () => {},
  clearCart: () => {},
  hasItem: () => false,
  quantityOf: () => 0,
});

/**
 * Cart accessor. In the running app this is always served by `<CartProvider>`;
 * the fallback exists only so a shell/component can render in isolation.
 */
export function useCart() {
  return useContext(CartContext) || EMPTY_CART_API;
}
