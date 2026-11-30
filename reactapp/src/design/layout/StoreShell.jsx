import { useEffect, useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import {
  LogOut,
  Menu,
  ShoppingBag,
  Sparkles,
  Store,
  User as UserIcon,
} from "lucide-react";
import { cn } from "../lib/cn";
import { useCart } from "../../cart/cartContext";
import Drawer from "../primitives/Drawer";
import IconButton from "../primitives/IconButton";

/**
 * StoreShell — the customer-facing chrome.
 *
 * Lighter and airier than the admin console, but built from the same tokens:
 * sticky glass header, generous content container, quiet footer.
 *
 * Only destinations that already exist are linked (browse, my orders, place
 * order, profile). No cart route or new feature is introduced here.
 */

function StoreNavLink({ item, onNavigate, size = "sm", cartCount = 0 }) {
  const Icon = item.icon;
  const showsCartCount = Boolean(item.cartBadge);

  return (
    <NavLink
      to={item.to}
      end={item.end}
      onClick={onNavigate}
      aria-label={
        showsCartCount
          ? `Cart, ${cartCount} ${cartCount === 1 ? "item" : "items"}`
          : undefined
      }
      className={({ isActive }) =>
        cn(
          "inline-flex items-center gap-2 rounded-field font-medium transition-colors duration-fast ease-spatial",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-soft",
          "focus-visible:ring-offset-2 focus-visible:ring-offset-surface-1",
          size === "sm" ? "px-3 py-2 text-label" : "px-3 py-2.5 text-body",
          isActive
            ? "bg-accent/15 text-ink"
            : "text-ink-muted hover:bg-white/[0.05] hover:text-ink"
        )
      }
    >
      {Icon && <Icon className="h-4 w-4" aria-hidden="true" />}
      {item.label}
      {showsCartCount && (
        <span
          className={cn(
            "inline-flex min-w-5 items-center justify-center rounded-pill px-1.5 text-caption font-semibold tabular-nums",
            cartCount > 0 ? "bg-accent text-white" : "bg-white/10 text-ink-subtle"
          )}
        >
          {cartCount}
        </span>
      )}
    </NavLink>
  );
}

export default function StoreShell({ navItems = [], children }) {
  const navigate = useNavigate();
  const cart = useCart();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  const user = {
    name: localStorage.getItem("userName") || "Customer",
    email: localStorage.getItem("userEmail") || "customer@example.com",
  };

  const handleLogout = () => {
    // Account isolation: a cart must never survive into the next account.
    cart.clearCart();
    localStorage.removeItem("token");
    localStorage.removeItem("role");
    localStorage.removeItem("userId");
    localStorage.removeItem("userName");
    localStorage.removeItem("userEmail");
    setMenuOpen(false);
    navigate("/login");
  };

  useEffect(() => {
    if (!menuOpen) return undefined;
    const onKey = (e) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [menuOpen]);

  return (
    <div className="spatial-canvas flex min-h-screen flex-col text-ink">
      {/* One polite live region for the whole shell: the bare badge digit is not
          a meaningful announcement, and one region avoids duplicate speech. */}
      <p className="sr-only" role="status" aria-live="polite">
        {`Cart, ${cart.totalQuantity} ${cart.totalQuantity === 1 ? "item" : "items"}`}
      </p>

      {/* ---------------- header ---------------- */}
      <header className="sticky top-0 z-20 px-3 pt-3 sm:px-5 sm:pt-4">
        <div className="mx-auto flex max-w-[1400px] items-center justify-between gap-3 rounded-panel border border-white/10 bg-surface-1/70 px-3 py-2 shadow-panel backdrop-blur-glass sm:px-5 sm:py-2.5">
          <div className="flex min-w-0 items-center gap-3">
            <IconButton
              label="Open navigation menu"
              className="md:hidden"
              onClick={() => setMobileOpen(true)}
              aria-expanded={mobileOpen}
            >
              <Menu />
            </IconButton>

            <Link
              to="/user/products"
              className="flex min-w-0 items-center gap-2.5 rounded-field focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-soft focus-visible:ring-offset-2 focus-visible:ring-offset-surface-1"
            >
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-field bg-gradient-to-br from-accent to-accent-secondary shadow-panel">
                <Store className="h-5 w-5 text-white" aria-hidden="true" />
              </span>
              <span className="min-w-0">
                <span className="block truncate text-body font-semibold text-ink">
                  ShopEasy
                </span>
                <span className="hidden truncate text-caption text-ink-subtle lg:block">
                  Curated everyday essentials
                </span>
              </span>
            </Link>
          </div>

          <nav aria-label="Store sections" className="hidden md:block">
            <ul className="flex items-center gap-1">
              {navItems.map((item) => (
                <li key={`${item.to}-${item.label}`}>
                  <StoreNavLink item={item} cartCount={cart.totalQuantity} />
                </li>
              ))}
            </ul>
          </nav>

          <div className="flex items-center gap-2">
            <span className="hidden items-center gap-1.5 rounded-pill border border-white/10 bg-surface-2/70 px-3 py-1.5 text-caption text-ink-muted lg:inline-flex">
              <Sparkles className="h-3.5 w-3.5 text-accent-secondary" aria-hidden="true" />
              Personalised picks inside
            </span>

            <div className="relative">
              <button
                type="button"
                onClick={() => setMenuOpen((v) => !v)}
                aria-expanded={menuOpen}
                aria-label={`Account menu — ${user.name}`}
                className={cn(
                  "flex items-center gap-2 rounded-field border border-white/10 bg-surface-2/70 py-1.5 pl-1.5 pr-2.5",
                  "transition-colors duration-fast hover:bg-surface-3/80",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-soft focus-visible:ring-offset-2 focus-visible:ring-offset-surface-1"
                )}
              >
                <span className="grid h-8 w-8 place-items-center rounded-pill bg-gradient-to-br from-accent to-accent-secondary text-label font-bold text-white">
                  {user.name.charAt(0).toUpperCase()}
                </span>
                <span className="hidden max-w-28 truncate text-label text-ink sm:block">
                  {user.name}
                </span>
              </button>

              {menuOpen && (
                <div
                  aria-label="Account"
                  className="absolute right-0 z-30 mt-2 w-56 overflow-hidden rounded-card border border-white/10 bg-surface-2 shadow-lift"
                >
                  <div className="border-b border-white/[0.06] px-4 py-3">
                    <p className="truncate text-label font-medium text-ink">{user.name}</p>
                    <p className="truncate text-caption text-ink-subtle">{user.email}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      navigate("/user/profile");
                    }}
                    className="flex w-full items-center gap-2 px-4 py-2.5 text-left text-label text-ink-muted transition-colors hover:bg-white/5 hover:text-ink focus-visible:bg-white/5 focus-visible:outline-none"
                  >
                    <UserIcon className="h-4 w-4" aria-hidden="true" />
                    Profile
                  </button>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="flex w-full items-center gap-2 px-4 py-2.5 text-left text-label text-ink-muted transition-colors hover:bg-white/5 hover:text-ink focus-visible:bg-white/5 focus-visible:outline-none"
                  >
                    <LogOut className="h-4 w-4" aria-hidden="true" />
                    Logout
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* ---------------- mobile navigation ---------------- */}
      <Drawer
        open={mobileOpen}
        onClose={() => setMobileOpen(false)}
        title="ShopEasy menu"
        side="left"
        width="sm"
      >
        <nav aria-label="Store sections">
          <ul className="space-y-1">
            {navItems.map((item) => (
              <li key={`drawer-${item.to}-${item.label}`}>
                <StoreNavLink
                  item={item}
                  size="lg"
                  cartCount={cart.totalQuantity}
                  onNavigate={() => setMobileOpen(false)}
                />
              </li>
            ))}
          </ul>
        </nav>
      </Drawer>

      {/* ---------------- content ---------------- */}
      <main className="mx-auto w-full max-w-[1400px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
        {children}
      </main>

      {/* ---------------- footer (existing destinations only) ---------------- */}
      <footer className="mt-6 border-t border-white/[0.06] bg-surface-0/60">
        <div className="mx-auto flex max-w-[1400px] flex-col gap-6 px-4 py-8 sm:px-6 lg:flex-row lg:items-start lg:justify-between lg:px-8">
          <div className="max-w-sm">
            <div className="flex items-center gap-2.5">
              <span className="grid h-8 w-8 place-items-center rounded-field bg-gradient-to-br from-accent to-accent-secondary">
                <Store className="h-4 w-4 text-white" aria-hidden="true" />
              </span>
              <span className="text-body font-semibold text-ink">ShopEasy</span>
            </div>
            <p className="mt-3 text-label text-ink-muted">
              A demo storefront for a full-stack e-commerce application. Payments are
              simulated and no card data is ever collected.
            </p>
          </div>

          <nav aria-label="Store footer">
            <ul className="flex flex-wrap gap-x-6 gap-y-2">
              {navItems.map((item) => (
                <li key={`footer-${item.to}-${item.label}`}>
                  <NavLink
                    to={item.to}
                    end={item.end}
                    className="rounded-field text-label text-ink-muted transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-soft"
                  >
                    {item.label}
                  </NavLink>
                </li>
              ))}
              <li>
                <NavLink
                  to="/user/profile"
                  className="rounded-field text-label text-ink-muted transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-soft"
                >
                  Profile
                </NavLink>
              </li>
            </ul>
          </nav>

          <p className="flex items-center gap-2 text-caption text-ink-subtle">
            <ShoppingBag className="h-3.5 w-3.5" aria-hidden="true" />
            Demo data resets when the backend restarts.
          </p>
        </div>
      </footer>
    </div>
  );
}
