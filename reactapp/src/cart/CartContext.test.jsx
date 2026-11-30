import React, { useState } from "react";
import { describe, it, expect, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import CartProvider from "./CartProvider";
import { useCart } from "./cartContext";
import { CART_STORAGE_KEY } from "./cartStorage";

const laptop = { id: 1, name: "Laptop", price: 100, stockQuantity: 5 };
const mouse = { id: 2, name: "Mouse", price: 50, stockQuantity: 8 };
const soldOut = { id: 3, name: "Sold out", price: 10, stockQuantity: 0 };
// Deliberately has more stock than the absolute per-line cap (999).
const bulk = { id: 4, name: "Bulk", price: 1, stockQuantity: 5000 };

function CartProbe() {
  const cart = useCart();
  const [last, setLast] = useState("");

  return (
    <div>
      <p data-testid="items">{JSON.stringify(cart.items)}</p>
      <p data-testid="total">{cart.totalQuantity}</p>
      <p data-testid="last">{last}</p>
      <button onClick={() => setLast(String(cart.addItem(laptop)))}>add-laptop</button>
      <button onClick={() => setLast(String(cart.addItem(mouse, 2)))}>add-mouse-2</button>
      <button onClick={() => setLast(String(cart.addItem(soldOut)))}>add-sold-out</button>
      <button onClick={() => cart.increment(1, 5)}>inc-laptop</button>
      <button onClick={() => cart.decrement(1)}>dec-laptop</button>
      <button onClick={() => setLast(JSON.stringify(cart.setQuantity(2, 0, 8)))}>set-zero</button>
      <button onClick={() => setLast(JSON.stringify(cart.setQuantity(2, 9, 8)))}>set-over-stock</button>
      <button onClick={() => setLast(JSON.stringify(cart.setQuantity(2, 3, 8)))}>set-mouse-3</button>
      <button onClick={() => cart.removeItem(2)}>remove-mouse</button>
      <button onClick={() => setLast(String(cart.addItem(bulk)))}>add-bulk</button>
      <button onClick={() => setLast(JSON.stringify(cart.setQuantity(4, 1000, 5000)))}>
        set-bulk-1000
      </button>
      <button onClick={() => cart.increment(4, 5000)}>inc-bulk</button>
      <button onClick={() => cart.increment(4)}>inc-bulk-nostock</button>
      <button onClick={() => setLast(JSON.stringify(cart.setQuantity(2, -3, 8)))}>
        set-negative
      </button>
      <button onClick={() => cart.clearCart()}>clear</button>
    </div>
  );
}

const setup = () => {
  const user = userEvent.setup();
  const view = render(
    <CartProvider>
      <CartProbe />
    </CartProvider>
  );
  return { user, view };
};

const items = () => JSON.parse(screen.getByTestId("items").textContent);
const stored = () => JSON.parse(localStorage.getItem(CART_STORAGE_KEY) || "null");

beforeEach(() => {
  localStorage.clear();
});

describe("CartProvider", () => {
  it("starts empty", () => {
    setup();
    expect(items()).toEqual([]);
    expect(screen.getByTestId("total")).toHaveTextContent("0");
  });

  it("adds items and sums the total quantity, not the line count", async () => {
    const { user } = setup();
    await user.click(screen.getByRole("button", { name: "add-laptop" }));
    await user.click(screen.getByRole("button", { name: "add-mouse-2" }));

    expect(items()).toEqual([
      { productId: 1, quantity: 1 },
      { productId: 2, quantity: 2 },
    ]);
    expect(screen.getByTestId("total")).toHaveTextContent("3");
    expect(screen.getByTestId("last")).toHaveTextContent("added");
  });

  it("refuses a product that is already in the cart", async () => {
    const { user } = setup();
    await user.click(screen.getByRole("button", { name: "add-laptop" }));
    await user.click(screen.getByRole("button", { name: "add-laptop" }));

    expect(screen.getByTestId("last")).toHaveTextContent("exists");
    expect(items()).toEqual([{ productId: 1, quantity: 1 }]);
  });

  it("refuses an out-of-stock product", async () => {
    const { user } = setup();
    await user.click(screen.getByRole("button", { name: "add-sold-out" }));

    expect(screen.getByTestId("last")).toHaveTextContent("out-of-stock");
    expect(items()).toEqual([]);
  });

  it("increments and decrements without leaving the 1..stock range", async () => {
    const { user } = setup();
    await user.click(screen.getByRole("button", { name: "add-laptop" }));

    await user.click(screen.getByRole("button", { name: "inc-laptop" }));
    expect(items()).toEqual([{ productId: 1, quantity: 2 }]);

    for (let i = 0; i < 6; i += 1) {
      await user.click(screen.getByRole("button", { name: "inc-laptop" }));
    }
    expect(items()).toEqual([{ productId: 1, quantity: 5 }]); // clamped to stock

    for (let i = 0; i < 8; i += 1) {
      await user.click(screen.getByRole("button", { name: "dec-laptop" }));
    }
    expect(items()).toEqual([{ productId: 1, quantity: 1 }]); // clamped to 1
  });

  it("validates explicit quantity changes", async () => {
    const { user } = setup();
    await user.click(screen.getByRole("button", { name: "add-mouse-2" }));

    await user.click(screen.getByRole("button", { name: "set-zero" }));
    expect(screen.getByTestId("last")).toHaveTextContent('"reason":"min"');

    await user.click(screen.getByRole("button", { name: "set-over-stock" }));
    expect(screen.getByTestId("last")).toHaveTextContent('"reason":"stock"');

    await user.click(screen.getByRole("button", { name: "set-mouse-3" }));
    expect(screen.getByTestId("last")).toHaveTextContent('"ok":true');
    expect(items()).toEqual([{ productId: 2, quantity: 3 }]);
  });

  it("caps an explicit quantity at 999 even when stock is higher", async () => {
    const { user } = setup();
    await user.click(screen.getByRole("button", { name: "add-bulk" }));

    await user.click(screen.getByRole("button", { name: "set-bulk-1000" }));

    expect(items()).toEqual([{ productId: 4, quantity: 999 }]);
    expect(screen.getByTestId("last")).toHaveTextContent('"quantity":999');
    // Storage keeps the same capped value — no divergence after a reload.
    expect(stored().items).toEqual([{ productId: 4, quantity: 999 }]);
  });

  it("never increments past 999, with or without stock data", async () => {
    const { user } = setup();
    await user.click(screen.getByRole("button", { name: "add-bulk" }));
    await user.click(screen.getByRole("button", { name: "set-bulk-1000" }));

    await user.click(screen.getByRole("button", { name: "inc-bulk" }));
    expect(items()).toEqual([{ productId: 4, quantity: 999 }]);

    await user.click(screen.getByRole("button", { name: "inc-bulk-nostock" }));
    expect(items()).toEqual([{ productId: 4, quantity: 999 }]);
  });

  it("keeps rejecting negative quantities", async () => {
    const { user } = setup();
    await user.click(screen.getByRole("button", { name: "add-mouse-2" }));

    await user.click(screen.getByRole("button", { name: "set-negative" }));

    expect(screen.getByTestId("last")).toHaveTextContent('"reason":"min"');
    expect(items()).toEqual([{ productId: 2, quantity: 2 }]);
  });

  it("removes a line and clears the whole cart", async () => {
    const { user } = setup();
    await user.click(screen.getByRole("button", { name: "add-laptop" }));
    await user.click(screen.getByRole("button", { name: "add-mouse-2" }));

    await user.click(screen.getByRole("button", { name: "remove-mouse" }));
    expect(items()).toEqual([{ productId: 1, quantity: 1 }]);

    await user.click(screen.getByRole("button", { name: "clear" }));
    expect(items()).toEqual([]);
    // An empty cart leaves nothing behind in storage.
    expect(stored()).toBeNull();
  });

  it("persists changes and rehydrates a new provider", async () => {
    const { user, view } = setup();
    await user.click(screen.getByRole("button", { name: "add-laptop" }));
    await user.click(screen.getByRole("button", { name: "add-mouse-2" }));

    expect(stored()).toEqual({
      version: 1,
      items: [
        { productId: 1, quantity: 1 },
        { productId: 2, quantity: 2 },
      ],
    });

    view.unmount();

    render(
      <CartProvider>
        <CartProbe />
      </CartProvider>
    );
    expect(items()).toEqual([
      { productId: 1, quantity: 1 },
      { productId: 2, quantity: 2 },
    ]);
    expect(screen.getByTestId("total")).toHaveTextContent("3");
  });

  it("recovers from a corrupt stored cart", () => {
    localStorage.setItem(CART_STORAGE_KEY, "}{");
    setup();

    expect(items()).toEqual([]);
    expect(screen.getByTestId("total")).toHaveTextContent("0");
  });

  it("clearing the cart is what isolates one account from the next", async () => {
    const { user, view } = setup();
    await user.click(screen.getByRole("button", { name: "add-laptop" }));
    expect(stored().items).toHaveLength(1);

    // StoreShell and Login both funnel through clearCart()/clearStoredCart().
    await user.click(screen.getByRole("button", { name: "clear" }));
    expect(stored()).toBeNull();

    view.unmount();

    render(
      <CartProvider>
        <CartProbe />
      </CartProvider>
    );
    expect(items()).toEqual([]);
  });
});
