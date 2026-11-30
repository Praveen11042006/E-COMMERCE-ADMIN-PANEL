import React from "react";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { Package, ShoppingBag, ShoppingCart } from "lucide-react";
import StoreShell from "./StoreShell";
import CartProvider from "../../cart/CartProvider";
import { CART_STORAGE_KEY } from "../../cart/cartStorage";
import { useCart } from "../../cart/cartContext";
import { renderWithRouter } from "../../test/test-utils";

const navigate = vi.fn();

vi.mock("react-router-dom", async () => {
  const actual = await vi.importActual("react-router-dom");
  return { ...actual, useNavigate: () => navigate };
});

const NAV = [
  { to: "/user/products", icon: Package, label: "Browse Products", end: true },
  { to: "/user/orders", icon: ShoppingCart, label: "My Orders" },
  { to: "/user/place-order", icon: ShoppingBag, label: "Cart", cartBadge: true },
];

const seedCart = (items) =>
  localStorage.setItem(CART_STORAGE_KEY, JSON.stringify({ version: 1, items }));

const renderShell = () =>
  renderWithRouter(
    <CartProvider>
      <StoreShell navItems={NAV}>
        <div>Shop body</div>
      </StoreShell>
    </CartProvider>,
    { route: "/user/products" }
  );

/** Minimal consumer used to drive a real cart mutation from inside the shell. */
function CartAdder() {
  const cart = useCart();
  return (
    <button
      onClick={() => cart.addItem({ id: 9, name: "Probe product", price: 5, stockQuantity: 5 })}
    >
      add-to-cart-probe
    </button>
  );
}

const renderShellWithAdder = () =>
  renderWithRouter(
    <CartProvider>
      <StoreShell navItems={NAV}>
        <CartAdder />
      </StoreShell>
    </CartProvider>,
    { route: "/user/products" }
  );

const liveRegions = () => document.querySelectorAll('[aria-live="polite"]');

beforeEach(() => {
  localStorage.clear();
  navigate.mockReset();
  localStorage.setItem("token", "test-token");
  localStorage.setItem("role", "USER");
  localStorage.setItem("userName", "Ada");
  localStorage.setItem("userEmail", "ada@example.test");
});

describe("StoreShell cart badge", () => {
  it("shows the total item quantity with an accessible name", () => {
    seedCart([
      { productId: 1, quantity: 2 },
      { productId: 2, quantity: 3 },
    ]);
    renderShell();

    const nav = screen.getByRole("navigation", { name: "Store sections" });
    const cartLink = within(nav).getByRole("link", { name: "Cart, 5 items" });
    expect(cartLink).toHaveAttribute("href", "/user/place-order");
    expect(within(cartLink).getByText("5")).toBeInTheDocument();
  });

  it("uses the singular for one item and still points at the checkout route", () => {
    seedCart([{ productId: 1, quantity: 1 }]);
    renderShell();

    const nav = screen.getByRole("navigation", { name: "Store sections" });
    expect(within(nav).getByRole("link", { name: "Cart, 1 item" })).toHaveAttribute(
      "href",
      "/user/place-order"
    );
  });

  it("shows a consistent zero when the cart is empty", () => {
    renderShell();

    const nav = screen.getByRole("navigation", { name: "Store sections" });
    const cartLink = within(nav).getByRole("link", { name: "Cart, 0 items" });
    expect(within(cartLink).getByText("0")).toBeInTheDocument();
  });

  it("renders the badge in the mobile drawer too", async () => {
    seedCart([{ productId: 1, quantity: 4 }]);
    renderShell();

    await userEvent.click(screen.getByRole("button", { name: "Open navigation menu" }));
    const drawer = screen.getByRole("dialog", { name: "ShopEasy menu" });
    expect(within(drawer).getByRole("link", { name: "Cart, 4 items" })).toBeInTheDocument();
  });

  it("exposes exactly one live region that announces the cart in words", () => {
    seedCart([
      { productId: 1, quantity: 2 },
      { productId: 2, quantity: 3 },
    ]);
    renderShell();

    const regions = liveRegions();
    expect(regions).toHaveLength(1);
    expect(regions[0]).toHaveTextContent("Cart, 5 items");
    expect(regions[0]).toHaveAttribute("role", "status");
  });

  it("announces the singular form for one item", () => {
    seedCart([{ productId: 1, quantity: 1 }]);
    renderShell();

    expect(liveRegions()[0]).toHaveTextContent("Cart, 1 item");
    expect(liveRegions()[0].textContent.trim()).toBe("Cart, 1 item");
  });

  it("announces zero when the cart is empty", () => {
    renderShell();

    expect(liveRegions()).toHaveLength(1);
    expect(liveRegions()[0]).toHaveTextContent("Cart, 0 items");
  });

  it("updates the announcement and the accessible name when the cart changes", async () => {
    const user = userEvent.setup();
    renderShellWithAdder();

    expect(liveRegions()[0]).toHaveTextContent("Cart, 0 items");

    await user.click(screen.getByRole("button", { name: "add-to-cart-probe" }));

    expect(liveRegions()[0]).toHaveTextContent("Cart, 1 item");
    // Same single region — no duplicate or second announcement channel.
    expect(liveRegions()).toHaveLength(1);
    const nav = screen.getByRole("navigation", { name: "Store sections" });
    expect(within(nav).getByRole("link", { name: "Cart, 1 item" })).toBeInTheDocument();
  });

  it("clears the persisted cart on logout", async () => {
    seedCart([{ productId: 1, quantity: 2 }]);
    renderShell();
    expect(JSON.parse(localStorage.getItem(CART_STORAGE_KEY)).items).toHaveLength(1);

    await userEvent.click(screen.getByRole("button", { name: /Account menu/ }));
    await userEvent.click(screen.getByRole("button", { name: "Logout" }));

    expect(localStorage.getItem(CART_STORAGE_KEY)).toBeNull();
    expect(localStorage.getItem("token")).toBeNull();
    expect(navigate).toHaveBeenCalledWith("/login");
  });
});
