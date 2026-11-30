import React from "react";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { Package, ShoppingCart } from "lucide-react";
import AdminShell from "./AdminShell";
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
  { to: "/admin/products", icon: Package, label: "Products", end: true },
  { to: "/admin/orders", icon: ShoppingCart, label: "Orders" },
];

const seedCart = (items) =>
  localStorage.setItem(CART_STORAGE_KEY, JSON.stringify({ version: 1, items }));

/** Consumer kept outside the shell's own subtree so it survives the navigation. */
function CartProbe() {
  const { totalQuantity } = useCart();
  return <p data-testid="cart-probe">{`Cart, ${totalQuantity} items`}</p>;
}

const renderShell = () =>
  renderWithRouter(
    <CartProvider>
      <CartProbe />
      <AdminShell navItems={NAV}>
        <div>Admin body</div>
      </AdminShell>
    </CartProvider>,
    { route: "/admin/profile" }
  );

beforeEach(() => {
  localStorage.clear();
  navigate.mockReset();
  localStorage.setItem("token", "test-token");
  localStorage.setItem("role", "ADMIN");
  localStorage.setItem("userName", "Admin");
  localStorage.setItem("userEmail", "admin@example.test");
});

describe("AdminShell logout", () => {
  it("clears the shared cart state and its storage", async () => {
    seedCart([
      { productId: 3, quantity: 2 },
      { productId: 5, quantity: 1 },
    ]);
    renderShell();

    expect(screen.getByTestId("cart-probe")).toHaveTextContent("Cart, 3 items");

    await userEvent.click(screen.getByRole("button", { name: /Account menu/ }));
    await userEvent.click(screen.getByRole("button", { name: "Logout" }));

    expect(screen.getByTestId("cart-probe")).toHaveTextContent("Cart, 0 items");
    expect(localStorage.getItem(CART_STORAGE_KEY)).toBeNull();
  });

  it("still clears the session and returns to the login page", async () => {
    seedCart([{ productId: 3, quantity: 1 }]);
    renderShell();

    await userEvent.click(screen.getByRole("button", { name: /Account menu/ }));
    await userEvent.click(screen.getByRole("button", { name: "Logout" }));

    expect(localStorage.getItem("token")).toBeNull();
    expect(localStorage.getItem("role")).toBeNull();
    expect(localStorage.getItem("userName")).toBeNull();
    expect(localStorage.getItem("userEmail")).toBeNull();
    expect(navigate).toHaveBeenCalledWith("/login");
  });
});
