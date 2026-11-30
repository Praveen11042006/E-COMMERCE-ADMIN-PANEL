import { describe, it, expect, vi, beforeEach } from "vitest";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Package, ShoppingCart } from "lucide-react";
import AdminShell from "./AdminShell";
import StoreShell from "./StoreShell";
import { renderWithRouter } from "../../test/test-utils";

const navigate = vi.fn();

vi.mock("react-router-dom", async () => {
  const actual = await vi.importActual("react-router-dom");
  return { ...actual, useNavigate: () => navigate };
});

const ADMIN_NAV = [
  { to: "/admin/products", icon: Package, label: "Products", end: true },
  { to: "/admin/orders", icon: ShoppingCart, label: "Orders" },
];

const STORE_NAV = [
  { to: "/user/products", icon: Package, label: "Browse Products", end: true },
  { to: "/user/orders", icon: ShoppingCart, label: "My Orders" },
];

beforeEach(() => {
  navigate.mockReset();
  localStorage.setItem("token", "test-token");
  localStorage.setItem("role", "ADMIN");
  localStorage.setItem("userName", "Admin");
  localStorage.setItem("userEmail", "admin@example.test");
});

describe("AdminShell", () => {
  it("renders every navigation destination", () => {
    renderWithRouter(
      <AdminShell navItems={ADMIN_NAV}>
        <div>Page body</div>
      </AdminShell>,
      { route: "/admin/products" }
    );

    const nav = screen.getByRole("navigation", { name: "Admin sections" });
    expect(within(nav).getByRole("link", { name: /Products/ })).toHaveAttribute(
      "href",
      "/admin/products"
    );
    expect(within(nav).getByRole("link", { name: /Orders/ })).toHaveAttribute(
      "href",
      "/admin/orders"
    );
    expect(screen.getByText("Page body")).toBeInTheDocument();
  });

  it("marks the active destination for assistive tech", () => {
    renderWithRouter(
      <AdminShell navItems={ADMIN_NAV}>
        <div>Page body</div>
      </AdminShell>,
      { route: "/admin/orders" }
    );

    const nav = screen.getByRole("navigation", { name: "Admin sections" });
    expect(within(nav).getByRole("link", { name: /Orders/ })).toHaveAttribute(
      "aria-current",
      "page"
    );
  });

  it("toggles the sidebar collapsed state", async () => {
    renderWithRouter(
      <AdminShell navItems={ADMIN_NAV}>
        <div>Page body</div>
      </AdminShell>,
      { route: "/admin/products" }
    );

    const toggle = screen.getByRole("button", { name: "Collapse sidebar" });
    expect(toggle).toHaveAttribute("aria-expanded", "true");

    await userEvent.click(toggle);

    const expand = screen.getByRole("button", { name: "Expand sidebar" });
    expect(expand).toHaveAttribute("aria-expanded", "false");
    // Labels stay available to assistive tech when the rail is compact.
    expect(screen.getAllByText("Products").length).toBeGreaterThan(0);
  });

  it("opens the mobile navigation drawer and closes it on selection", async () => {
    renderWithRouter(
      <AdminShell navItems={ADMIN_NAV}>
        <div>Page body</div>
      </AdminShell>,
      { route: "/admin/products" }
    );

    await userEvent.click(screen.getByRole("button", { name: "Open navigation menu" }));

    const drawer = screen.getByRole("dialog", { name: "Admin menu" });
    expect(drawer).toBeInTheDocument();

    await userEvent.click(within(drawer).getByRole("link", { name: /Orders/ }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("logs out from the profile menu", async () => {
    renderWithRouter(
      <AdminShell navItems={ADMIN_NAV}>
        <div>Page body</div>
      </AdminShell>,
      { route: "/admin/products" }
    );

    await userEvent.click(screen.getByRole("button", { name: /Account menu/ }));
    await userEvent.click(screen.getByRole("button", { name: "Logout" }));

    expect(localStorage.getItem("token")).toBeNull();
    expect(navigate).toHaveBeenCalledWith("/login");
  });

  it("closes the profile menu with Escape", async () => {
    renderWithRouter(
      <AdminShell navItems={ADMIN_NAV}>
        <div>Page body</div>
      </AdminShell>,
      { route: "/admin/products" }
    );

    await userEvent.click(screen.getByRole("button", { name: /Account menu/ }));
    expect(screen.getByRole("button", { name: "Logout" })).toBeInTheDocument();

    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("button", { name: "Logout" })).not.toBeInTheDocument();
  });
});

describe("StoreShell", () => {
  it("renders the customer header, navigation and footer", () => {
    renderWithRouter(
      <StoreShell navItems={STORE_NAV}>
        <div>Shop body</div>
      </StoreShell>,
      { route: "/user/products" }
    );

    // Brand appears in both the header and the footer by design.
    expect(screen.getAllByText("ShopEasy").length).toBeGreaterThan(0);

    const headerNav = screen.getByRole("navigation", { name: "Store sections" });
    expect(within(headerNav).getByRole("link", { name: /My Orders/ })).toHaveAttribute(
      "href",
      "/user/orders"
    );

    const footerNav = screen.getByRole("navigation", { name: "Store footer" });
    expect(within(footerNav).getByRole("link", { name: "Profile" })).toHaveAttribute(
      "href",
      "/user/profile"
    );

    expect(screen.getByText("Shop body")).toBeInTheDocument();
  });

  it("opens the mobile menu and closes it after choosing a destination", async () => {
    renderWithRouter(
      <StoreShell navItems={STORE_NAV}>
        <div>Shop body</div>
      </StoreShell>,
      { route: "/user/products" }
    );

    await userEvent.click(screen.getByRole("button", { name: "Open navigation menu" }));
    const drawer = screen.getByRole("dialog", { name: "ShopEasy menu" });
    expect(drawer).toBeInTheDocument();

    await userEvent.click(within(drawer).getByRole("link", { name: /My Orders/ }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("logs out from the profile menu", async () => {
    renderWithRouter(
      <StoreShell navItems={STORE_NAV}>
        <div>Shop body</div>
      </StoreShell>,
      { route: "/user/products" }
    );

    await userEvent.click(screen.getByRole("button", { name: /Account menu/ }));
    await userEvent.click(screen.getByRole("button", { name: "Logout" }));

    expect(localStorage.getItem("token")).toBeNull();
    expect(navigate).toHaveBeenCalledWith("/login");
  });
});
