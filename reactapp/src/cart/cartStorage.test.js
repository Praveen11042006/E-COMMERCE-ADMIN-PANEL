import { describe, it, expect, beforeEach, vi } from "vitest";
import {
  CART_SCHEMA_VERSION,
  CART_STORAGE_KEY,
  clearStoredCart,
  emptyCart,
  readCart,
  sanitizeCart,
  writeCart,
} from "./cartStorage";

const raw = (value) => localStorage.setItem(CART_STORAGE_KEY, value);
const stored = () => localStorage.getItem(CART_STORAGE_KEY);

beforeEach(() => {
  localStorage.clear();
});

describe("cartStorage", () => {
  it("uses a versioned storage key", () => {
    expect(CART_STORAGE_KEY).toBe("shopeasy.cart.v1");
    expect(CART_SCHEMA_VERSION).toBe(1);
  });

  it("starts empty when nothing is stored", () => {
    expect(readCart()).toEqual(emptyCart());
    expect(readCart()).toEqual({ version: 1, items: [] });
  });

  it("round-trips only productId and quantity", () => {
    writeCart({
      version: CART_SCHEMA_VERSION,
      items: [
        { productId: 1, quantity: 2 },
        { productId: 2, quantity: 1 },
      ],
    });

    const persisted = JSON.parse(stored());
    expect(persisted).toEqual({
      version: 1,
      items: [
        { productId: 1, quantity: 2 },
        { productId: 2, quantity: 1 },
      ],
    });
    // No price, name, total or credential may ever reach storage.
    expect(Object.keys(persisted).sort()).toEqual(["items", "version"]);
    expect(Object.keys(persisted.items[0]).sort()).toEqual(["productId", "quantity"]);
    expect(readCart().items).toHaveLength(2);
  });

  it("recovers from corrupt JSON and removes the bad key", () => {
    raw("{not json");

    expect(readCart()).toEqual(emptyCart());
    expect(stored()).toBeNull();
  });

  it("discards an outdated schema version", () => {
    raw(JSON.stringify({ version: 0, items: [{ productId: 1, quantity: 1 }] }));

    expect(readCart()).toEqual(emptyCart());
    expect(stored()).toBeNull();
  });

  it("drops invalid product ids and quantities", () => {
    const clean = sanitizeCart({
      version: 1,
      items: [
        { productId: 1, quantity: 2 },
        { productId: 0, quantity: 1 },
        { productId: -4, quantity: 1 },
        { productId: 1.5, quantity: 1 },
        { productId: "abc", quantity: 1 },
        { productId: 4, quantity: 0 },
        { productId: 5, quantity: -2 },
        { productId: 6, quantity: "x" },
        null,
        "junk",
      ],
    });

    expect(clean.items).toEqual([{ productId: 1, quantity: 2 }]);
  });

  it("merges duplicate lines and caps quantity", () => {
    const clean = sanitizeCart({
      version: 1,
      items: [
        { productId: 1, quantity: 2 },
        { productId: 1, quantity: 3 },
        { productId: 2, quantity: 5000 },
      ],
    });

    expect(clean.items).toEqual([
      { productId: 1, quantity: 5 },
      { productId: 2, quantity: 999 },
    ]);
  });

  it("treats a non-object payload as empty", () => {
    raw(JSON.stringify([1, 2, 3]));
    expect(readCart()).toEqual(emptyCart());

    raw(JSON.stringify({ version: 1, items: "nope" }));
    expect(readCart()).toEqual(emptyCart());
  });

  it("normalises what it writes", () => {
    const returned = writeCart({ version: 1, items: [{ productId: "3", quantity: "2" }] });
    expect(returned.items).toEqual([{ productId: 3, quantity: 2 }]);
    expect(JSON.parse(stored()).items).toEqual([{ productId: 3, quantity: 2 }]);
  });

  it("clears the persisted cart", () => {
    writeCart({ version: 1, items: [{ productId: 1, quantity: 1 }] });
    clearStoredCart();
    expect(stored()).toBeNull();
    expect(readCart().items).toEqual([]);
  });

  it("never throws when storage is unavailable", () => {
    const broken = {
      getItem: vi.fn(() => {
        throw new Error("denied");
      }),
      setItem: vi.fn(() => {
        throw new Error("quota");
      }),
      removeItem: vi.fn(() => {
        throw new Error("denied");
      }),
    };

    expect(readCart(broken)).toEqual(emptyCart());
    expect(writeCart({ version: 1, items: [{ productId: 1, quantity: 1 }] }, broken)).toEqual({
      version: 1,
      items: [{ productId: 1, quantity: 1 }],
    });
    expect(() => clearStoredCart(broken)).not.toThrow();
  });
});
