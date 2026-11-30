import { useEffect, useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import {
  ChevronLeft,
  ChevronRight,
  LogOut,
  Menu,
  ShieldCheck,
  Store,
  User as UserIcon,
} from "lucide-react";
import { cn } from "../lib/cn";
import { useCart } from "../../cart/cartContext";
import Drawer from "../primitives/Drawer";
import IconButton from "../primitives/IconButton";

/**
 * AdminShell — the spatial admin chrome.
 *
 * Layout
 *   desktop (≥lg): fixed rail 72px collapsed / 248px expanded + floating
 *                  glass command bar; content offset to match the rail.
 *   mobile (<lg):  rail is hidden, navigation moves into a focus-trapped
 *                  Drawer opened from the command bar.
 *
 * Behaviour that must not change: every destination from the previous
 * top-nav is preserved, logout clears the same localStorage keys and
 * navigates to /login, and the profile trigger stays a button whose
 * accessible name contains the user's name.
 */

function NavItem({ item, compact, onNavigate }) {
  const Icon = item.icon;

  return (
    <NavLink
      to={item.to}
      end={item.end}
      onClick={onNavigate}
      title={compact ? item.label : undefined}
      className={({ isActive }) =>
        cn(
          "group relative flex items-center gap-3 rounded-field px-3 py-2.5 text-label font-medium",
          "transition-colors duration-fast ease-spatial",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-soft",
          "focus-visible:ring-offset-2 focus-visible:ring-offset-surface-1",
          isActive
            ? "bg-accent/15 text-ink"
            : "text-ink-muted hover:bg-white/[0.04] hover:text-ink",
          compact && "justify-center px-0"
        )
      }
    >
      {({ isActive }) => (
        <>
          <span
            aria-hidden="true"
            className={cn(
              "absolute left-0 top-1/2 h-5 w-0.5 -translate-y-1/2 rounded-pill bg-accent-soft transition-opacity",
              isActive ? "opacity-100" : "opacity-0"
            )}
          />
          <Icon
            aria-hidden="true"
            className={cn("h-5 w-5 shrink-0", isActive && "text-accent-soft")}
          />
          <span className={cn("truncate", compact && "sr-only")}>{item.label}</span>
        </>
      )}
    </NavLink>
  );
}

export default function AdminShell({ navItems = [], children, areaLabel = "Admin" }) {
  const navigate = useNavigate();
  const cart = useCart();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  const user = {
    name: localStorage.getItem("userName") || "Admin User",
    email: localStorage.getItem("userEmail") || "admin@example.com",
    role: localStorage.getItem("role") || "ADMIN",
  };

  const handleLogout = () => {
    // Same session teardown as StoreShell: the shared cart belongs to the
    // signed-in session, so an admin logout clears it too.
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

  const brand = (compact) => (
    <div className="flex min-w-0 items-center gap-2.5">
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-field bg-accent shadow-panel">
        <Store className="h-5 w-5 text-white" aria-hidden="true" />
      </span>
      {!compact && (
        <span className="min-w-0">
          <span className="block truncate text-body font-semibold text-ink">
            Admin Console
          </span>
          <span className="block truncate text-caption uppercase tracking-wide text-ink-subtle">
            {areaLabel}
          </span>
        </span>
      )}
    </div>
  );

  return (
    <div className="spatial-canvas min-h-screen text-ink">
      {/* ---------------- desktop rail ---------------- */}
      <aside
        id="admin-sidebar"
        className={cn(
          "fixed inset-y-0 left-0 z-sticky hidden flex-col border-r border-white/[0.06] bg-surface-1/80 backdrop-blur-glass lg:flex",
          "transition-[width] duration-base ease-spatial motion-reduce:transition-none",
          collapsed ? "w-rail" : "w-rail-wide"
        )}
      >
        <div
          className={cn(
            "flex h-16 items-center border-b border-white/[0.06]",
            collapsed ? "justify-center px-2" : "justify-between px-4"
          )}
        >
          {brand(collapsed)}
        </div>

        <nav aria-label="Admin sections" className="flex-1 overflow-y-auto p-2">
          <ul className="space-y-1">
            {navItems.map((item) => (
              <li key={item.to}>
                <NavItem item={item} compact={collapsed} />
              </li>
            ))}
          </ul>
        </nav>

        <div className={cn("border-t border-white/[0.06] p-2", collapsed && "flex justify-center")}>
          <IconButton
            label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            size="sm"
            aria-expanded={!collapsed}
            aria-controls="admin-sidebar"
            onClick={() => setCollapsed((v) => !v)}
            className="w-full justify-center gap-2"
          >
            {collapsed ? <ChevronRight /> : <ChevronLeft />}
            {!collapsed && <span className="text-label text-ink-muted">Collapse</span>}
          </IconButton>
        </div>
      </aside>

      {/* ---------------- mobile drawer nav ---------------- */}
      <Drawer
        open={mobileOpen}
        onClose={() => setMobileOpen(false)}
        title="Admin menu"
        side="left"
        width="sm"
      >
        <nav aria-label="Admin sections">
          <ul className="space-y-1">
            {navItems.map((item) => (
              <li key={item.to}>
                <NavItem item={item} onNavigate={() => setMobileOpen(false)} />
              </li>
            ))}
          </ul>
        </nav>
      </Drawer>

      {/* ---------------- content column ---------------- */}
      <div
        className={cn(
          "flex min-h-screen flex-col",
          "transition-[padding] duration-base ease-spatial motion-reduce:transition-none",
          collapsed ? "lg:pl-rail" : "lg:pl-rail-wide"
        )}
      >
        {/* floating glass command bar */}
        <header className="sticky top-0 z-10 px-3 pt-3 sm:px-5 sm:pt-4">
          <div className="flex items-center justify-between gap-3 rounded-panel border border-white/10 bg-surface-1/70 px-3 py-2 shadow-panel backdrop-blur-glass sm:px-4">
            <div className="flex min-w-0 items-center gap-2">
              <IconButton
                label="Open navigation menu"
                className="lg:hidden"
                onClick={() => setMobileOpen(true)}
                aria-expanded={mobileOpen}
              >
                <Menu />
              </IconButton>

              <span className="hidden items-center gap-2 text-label text-ink-muted lg:flex">
                <ShieldCheck className="h-4 w-4 text-accent-soft" aria-hidden="true" />
                Signed in as
                <span className="font-medium text-ink">{user.role === "ADMIN" ? "Administrator" : user.role}</span>
              </span>

              <span className="truncate text-body font-semibold text-ink lg:hidden">
                Admin Console
              </span>
            </div>

            {/* profile menu — keeps a button whose name contains the user name */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setMenuOpen((v) => !v)}
                aria-expanded={menuOpen}
                aria-label={`Account menu — ${user.name}`}
                className={cn(
                  "flex items-center gap-2 rounded-field border border-white/10 bg-surface-2/70 py-1.5 pl-1.5 pr-3",
                  "transition-colors duration-fast hover:bg-surface-3/80",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-soft focus-visible:ring-offset-2 focus-visible:ring-offset-surface-1"
                )}
              >
                <span className="grid h-8 w-8 place-items-center rounded-pill bg-accent text-label font-bold text-white">
                  {user.name.charAt(0).toUpperCase()}
                </span>
                <span className="hidden max-w-32 truncate text-label text-ink sm:block">
                  {user.name}
                </span>
              </button>

              {menuOpen && (
                <div
                  aria-label="Account"
                  className="absolute right-0 z-20 mt-2 w-56 overflow-hidden rounded-card border border-white/10 bg-surface-2 shadow-lift"
                >
                  <div className="border-b border-white/[0.06] px-4 py-3">
                    <p className="truncate text-label font-medium text-ink">{user.name}</p>
                    <p className="truncate text-caption text-ink-subtle">{user.email}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      navigate("/admin/profile");
                    }}
                    className="flex w-full items-center gap-2 px-4 py-2.5 text-left text-label text-ink-muted transition-colors hover:bg-white/5 hover:text-ink focus-visible:outline-none focus-visible:bg-white/5"
                  >
                    <UserIcon className="h-4 w-4" aria-hidden="true" />
                    Profile
                  </button>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="flex w-full items-center gap-2 px-4 py-2.5 text-left text-label text-ink-muted transition-colors hover:bg-white/5 hover:text-ink focus-visible:outline-none focus-visible:bg-white/5"
                  >
                    <LogOut className="h-4 w-4" aria-hidden="true" />
                    Logout
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1400px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}
