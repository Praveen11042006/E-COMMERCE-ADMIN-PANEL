import React from "react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, it, expect, vi, beforeEach } from "vitest";
import ProductDetails from "./ProductDetails";
import CartProvider from "../cart/CartProvider";
import { CART_STORAGE_KEY } from "../cart/cartStorage";

const getProduct = vi.fn();
vi.mock("../utils/api", () => ({
  getProduct: (...args) => getProduct(...args),
}));

const product = {
  id: 7,
  name: "Mechanical Keyboard",
  description: "Tactile switches, compact layout.",
  price: 4500,
  category: "Electronics",
  stockQuantity: 4,
  imageUrl: "",
};

const renderDetails = (id = "7") =>
  render(
    <MemoryRouter initialEntries={[`/user/products/${id}`]}>
      <CartProvider>
        <Routes>
          <Route path="/user/products/:id" element={<ProductDetails />} />
          <Route path="/user/products" element={<div>Catalogue page</div>} />
          <Route path="/user/place-order" element={<div>Checkout page</div>} />
        </Routes>
      </CartProvider>
    </MemoryRouter>
  );

beforeEach(() => {
  localStorage.clear();
  getProduct.mockReset();
});

describe("ProductDetails", () => {
  it("shows only real product fields", async () => {
    getProduct.mockResolvedValue({ data: product });
    renderDetails();

    expect(await screen.findByRole("heading", { name: "Mechanical Keyboard" })).toBeInTheDocument();
    expect(getProduct).toHaveBeenCalledWith("7");
    expect(screen.getAllByText("Tactile switches, compact layout.").length).toBeGreaterThan(0);
    expect(screen.getByText("₹4,500")).toBeInTheDocument();
    expect(screen.getAllByText("Electronics").length).toBeGreaterThan(0);
    expect(screen.getByText("4 in stock")).toBeInTheDocument();
    expect(screen.getByText("No image available")).toBeInTheDocument();

    // Nothing invented: no ratings, reviews or specifications.
    expect(screen.queryByText(/review/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/rating/i)).not.toBeInTheDocument();
  });

  it("renders a not-found state for a missing product", async () => {
    getProduct.mockRejectedValue({ response: { status: 404 } });
    renderDetails("999");

    expect(await screen.findByText("Product not found")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Back to catalogue/ })).toHaveAttribute(
      "href",
      "/user/products"
    );
  });

  it("renders an error state with a retry for API failures", async () => {
    getProduct.mockRejectedValueOnce(new Error("network"));
    renderDetails();

    expect(await screen.findByText("Could not load this product")).toBeInTheDocument();

    getProduct.mockResolvedValueOnce({ data: product });
    await userEvent.setup().click(screen.getByRole("button", { name: /Try again|Retry/ }));
    expect(await screen.findByRole("heading", { name: "Mechanical Keyboard" })).toBeInTheDocument();
  });

  it("does not allow adding an out-of-stock product", async () => {
    getProduct.mockResolvedValue({ data: { ...product, stockQuantity: 0 } });
    renderDetails();

    const add = await screen.findByRole("button", { name: "Out of stock" });
    expect(add).toBeDisabled();
    expect(screen.getAllByText("Out of stock").length).toBeGreaterThan(0);
  });

  it("adds the product to the cart through the shared context", async () => {
    getProduct.mockResolvedValue({ data: product });
    const user = userEvent.setup();
    renderDetails();

    await user.click(await screen.findByRole("button", { name: "Add to Cart" }));

    expect(await screen.findByText(/added to your cart/)).toBeInTheDocument();
    expect(JSON.parse(localStorage.getItem(CART_STORAGE_KEY))).toEqual({
      version: 1,
      items: [{ productId: 7, quantity: 1 }],
    });

    // The quantity control replaces the add button once the product is in the cart.
    expect(screen.getByRole("button", { name: /Increase quantity/ })).toBeEnabled();
    expect(screen.getByText("View cart & checkout")).toHaveAttribute("href", "/user/place-order");
  });

  it("clamps the in-cart quantity to the available stock", async () => {
    getProduct.mockResolvedValue({ data: product });
    const user = userEvent.setup();
    renderDetails();

    await user.click(await screen.findByRole("button", { name: "Add to Cart" }));
    const increase = screen.getByRole("button", { name: /Increase quantity/ });
    for (let i = 0; i < 5; i += 1) {
      if (increase.hasAttribute("disabled")) break;
      await user.click(increase);
    }

    await waitFor(() => {
      const stored = JSON.parse(localStorage.getItem(CART_STORAGE_KEY));
      expect(stored.items[0].quantity).toBe(4);
    });
  });

  it("announces quantity changes once, with product context and the stock ceiling", async () => {
    getProduct.mockResolvedValue({ data: product });
    const user = userEvent.setup();
    renderDetails();

    await user.click(await screen.findByRole("button", { name: "Add to Cart" }));

    const group = screen.getByRole("group", {
      name: "Quantity for Mechanical Keyboard",
    });

    // The visible digit is decorative: no aria-live, no duplicate speech.
    const digit = within(group).getByText("1");
    expect(digit).toHaveAttribute("aria-hidden", "true");
    expect(digit).not.toHaveAttribute("aria-live");

    expect(screen.getByText("Quantity 1 of 4.")).toBeInTheDocument();

    await user.click(
      within(group).getByRole("button", { name: /Increase quantity/ })
    );
    expect(screen.getByText("Quantity 2 of 4.")).toBeInTheDocument();

    await user.click(
      within(group).getByRole("button", { name: /Increase quantity/ })
    );
    await user.click(
      within(group).getByRole("button", { name: /Increase quantity/ })
    );

    expect(
      screen.getByText("Quantity 4 of 4. Maximum available reached.")
    ).toBeInTheDocument();
    expect(
      within(group).getByRole("button", { name: /Increase quantity/ })
    ).toBeDisabled();

    // Exactly one polite live region for the stepper (the page has no shell here).
    expect(document.querySelectorAll('[aria-live="polite"]')).toHaveLength(1);
  });
});
