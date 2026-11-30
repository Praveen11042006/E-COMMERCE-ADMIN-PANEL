import React from "react";
import { screen, waitFor } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import Home from "./Home";
import { renderWithRouter } from "../test/test-utils";

const fetchProductsPaged = vi.fn();
const fetchRecommendations = vi.fn();
const fetchOrderStats = vi.fn();

vi.mock("../utils/api", () => ({
  fetchProductsPaged: (...args) => fetchProductsPaged(...args),
  fetchRecommendations: (...args) => fetchRecommendations(...args),
  fetchOrderStats: (...args) => fetchOrderStats(...args),
}));

const page = (content) => ({
  data: { content, page: 0, size: 6, totalElements: content.length, totalPages: 1 },
});

const products = [
  { id: 1, name: "Laptop", description: "Fast laptop", price: 1000, category: "Electronics", stockQuantity: 3, imageUrl: "" },
  { id: 2, name: "Mug", description: "Ceramic mug", price: 250, category: "Home", stockQuantity: 0, imageUrl: "" },
];

beforeEach(() => {
  localStorage.clear();
  fetchProductsPaged.mockReset().mockResolvedValue(page(products));
  fetchRecommendations.mockReset();
  fetchOrderStats.mockReset();
});

describe("Home", () => {
  it("renders the public marketing homepage for a signed-out visitor", async () => {
    renderWithRouter(<Home />);

    expect(
      screen.getByRole("heading", { level: 1, name: /Everyday essentials/ })
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Login" })).toHaveAttribute("href", "/login");
    expect(screen.getAllByRole("link", { name: "Register" })[0]).toHaveAttribute(
      "href",
      "/register"
    );
    expect(screen.getByRole("link", { name: /Sign in to shop/ })).toHaveAttribute(
      "href",
      "/login"
    );

    // Live featured products come from the public catalogue endpoint.
    expect(await screen.findByRole("heading", { name: "Laptop" })).toBeInTheDocument();
    expect(screen.getByText("₹1,000")).toBeInTheDocument();
    expect(screen.getByText("Out of stock")).toBeInTheDocument();
  });

  it("only calls the public product endpoint when signed out", async () => {
    renderWithRouter(<Home />);

    await screen.findByRole("heading", { name: "Laptop" });

    expect(fetchProductsPaged).toHaveBeenCalledWith({
      page: 0,
      size: 6,
      sort: "name,asc",
    });
    // No recommendations, admin stats or other authenticated endpoints.
    expect(fetchRecommendations).not.toHaveBeenCalled();
    expect(fetchOrderStats).not.toHaveBeenCalled();
  });

  it("gives a signed-in USER a continuation to the storefront", async () => {
    localStorage.setItem("token", "jwt");
    localStorage.setItem("role", "USER");
    renderWithRouter(<Home />);

    const continuation = screen.getAllByRole("link", { name: /Continue shopping/i });
    expect(continuation[0]).toHaveAttribute("href", "/user/products");
    expect(screen.queryByRole("link", { name: "Login" })).not.toBeInTheDocument();
    expect(await screen.findByRole("heading", { name: "Laptop" })).toBeInTheDocument();
  });

  it("gives a signed-in ADMIN a continuation to the admin console", async () => {
    localStorage.setItem("token", "jwt");
    localStorage.setItem("role", "ADMIN");
    renderWithRouter(<Home />);

    const continuation = screen.getAllByRole("link", { name: /Admin console/i });
    expect(continuation[0]).toHaveAttribute("href", "/admin/products");
    expect(screen.queryByRole("link", { name: "Login" })).not.toBeInTheDocument();
  });

  it("degrades gracefully when the catalogue request fails", async () => {
    fetchProductsPaged.mockRejectedValue(new Error("offline"));
    renderWithRouter(<Home />);

    await waitFor(() =>
      expect(screen.getByText(/Featured products are unavailable/)).toBeInTheDocument()
    );
    // The hero and the calls to action still render.
    expect(screen.getByRole("link", { name: /Sign in to shop/ })).toBeInTheDocument();
  });
});
