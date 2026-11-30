import React from "react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, it, expect, vi, beforeEach } from "vitest";
import UserDashboard from "../Dashboard/UserDashboard";
import AdminDashboard from "../Dashboard/AdminDashboard";
import CartProvider from "../cart/CartProvider";
import { CART_STORAGE_KEY } from "../cart/cartStorage";
import { useCart } from "../cart/cartContext";

const getCurrentUser = vi.fn();

vi.mock("../utils/api", async () => {
  const actual = await vi.importActual("../utils/api");
  return { ...actual, getCurrentUser: (...args) => getCurrentUser(...args) };
});

// Rendered outside the dashboard so the badge stays mounted after logout
// navigates away from /user/profile.
function CartBadgeProbe() {
  const { totalQuantity } = useCart();
  return <p data-testid="cart-probe">{`Cart, ${totalQuantity} items`}</p>;
}

const renderProfile = () =>
  render(
    <MemoryRouter initialEntries={["/user/profile"]}>
      <CartProvider>
        <CartBadgeProbe />
        <Routes>
          <Route path="/user/*" element={<UserDashboard />} />
          <Route path="/login" element={<p>Login screen</p>} />
        </Routes>
      </CartProvider>
    </MemoryRouter>
  );

// The admin shell renders no page heading of its own, so "/admin/profile"
// must carry the document's single h1.
const renderAdminProfile = () =>
  render(
    <MemoryRouter initialEntries={["/admin/profile"]}>
      <CartProvider>
        <Routes>
          <Route path="/admin/*" element={<AdminDashboard />} />
        </Routes>
      </CartProvider>
    </MemoryRouter>
  );

const seedSession = () => {
  localStorage.setItem("token", "test-token");
  localStorage.setItem("role", "USER");
  localStorage.setItem("userName", "Ada");
  localStorage.setItem("userEmail", "ada@example.test");
};

beforeEach(() => {
  localStorage.clear();
  getCurrentUser.mockReset();
  getCurrentUser.mockResolvedValue({
    data: {
      id: 1,
      name: "Ada",
      email: "ada@example.test",
      role: "USER",
      createdAt: "2026-01-01T00:00:00",
      lastLogin: null,
    },
  });
});

describe("Profile page", () => {
  it("keeps exactly one h1 — the dashboard greeting — and titles the page with h2", async () => {
    seedSession();
    renderProfile();

    expect(
      await screen.findByRole("heading", { name: "Profile", level: 2 })
    ).toBeInTheDocument();

    const h1s = screen.getAllByRole("heading", { level: 1 });
    expect(h1s).toHaveLength(1);
    expect(h1s[0]).toHaveTextContent("Welcome, Ada!");
  });

  it("keeps exactly one h1 on the admin profile without changing its size", async () => {
    seedSession();
    localStorage.setItem("role", "ADMIN");
    renderAdminProfile();

    const h1 = await screen.findByRole("heading", { name: "Profile", level: 1 });
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    // Same 28px display size the h2 carried before (text-h1) — no visual change.
    expect(h1.className).toContain("text-h1");
  });

  it("clears the shared cart, its storage and the session when Profile logs out", async () => {
    seedSession();
    localStorage.setItem(
      CART_STORAGE_KEY,
      JSON.stringify({
        version: 1,
        items: [
          { productId: 7, quantity: 2 },
          { productId: 9, quantity: 1 },
        ],
      })
    );

    const user = userEvent.setup();
    renderProfile();

    expect(
      await screen.findByRole("heading", { name: "Profile", level: 2 })
    ).toBeInTheDocument();
    expect(screen.getByTestId("cart-probe")).toHaveTextContent("Cart, 3 items");

    await user.click(screen.getByRole("button", { name: "Logout" }));

    expect(await screen.findByText("Login screen")).toBeInTheDocument();
    expect(screen.getByTestId("cart-probe")).toHaveTextContent("Cart, 0 items");
    expect(localStorage.getItem(CART_STORAGE_KEY)).toBeNull();
    expect(localStorage.getItem("token")).toBeNull();
    expect(localStorage.getItem("role")).toBeNull();
    expect(localStorage.getItem("userName")).toBeNull();
  });
});
