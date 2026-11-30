import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  ImageOff,
  LayoutDashboard,
  Package,
  ReceiptText,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Store,
} from "lucide-react";
import { fetchProductsPaged } from "../utils/api.js";
import { formatINR } from "../design/lib/format.js";
import { Badge, Card, SectionHeader, Skeleton } from "../design/primitives";

const FEATURED_SIZE = 6;

const HIGHLIGHTS = [
  {
    icon: Package,
    title: "A real catalogue",
    text: "Every product is served by the live inventory API — no placeholder data.",
  },
  {
    icon: ShieldCheck,
    title: "Safe mock checkout",
    text: "Payments are simulated end to end; no card details are ever collected.",
  },
  {
    icon: ReceiptText,
    title: "Invoices you can keep",
    text: "Each paid order produces a server-generated invoice you can print or download.",
  },
];

/**
 * Public marketing homepage at `/`.
 *
 * Signed-out visitors see this page and two calls to action. Signed-in visitors
 * get a continuation link to their own surface. It only ever calls the public
 * product GET endpoint — never recommendations, admin stats or any other
 * authenticated API — so it renders cleanly without a session.
 */
export default function Home() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  const token = typeof window !== "undefined" ? localStorage.getItem("token") : null;
  const role = typeof window !== "undefined" ? localStorage.getItem("role") : null;
  const isSignedIn = Boolean(token && role);
  const isAdmin = role === "ADMIN";

  useEffect(() => {
    let cancelled = false;
    fetchProductsPaged({ page: 0, size: FEATURED_SIZE, sort: "name,asc" })
      .then((res) => {
        if (cancelled) return;
        const content = res?.data?.content;
        setProducts(Array.isArray(content) ? content : []);
        setFailed(false);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="spatial-canvas min-h-screen text-ink">
      {/* ---------------- header ---------------- */}
      <header className="sticky top-0 z-sticky px-3 pt-3 sm:px-5 sm:pt-4">
        <div className="mx-auto flex max-w-[1400px] items-center justify-between gap-3 rounded-panel border border-white/10 bg-surface-1/70 px-3 py-2 shadow-panel backdrop-blur-glass sm:px-5 sm:py-2.5">
          <Link
            to="/"
            className="flex min-w-0 items-center gap-2.5 rounded-field focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-soft"
          >
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-field bg-gradient-to-br from-accent to-accent-secondary shadow-panel">
              <Store className="h-5 w-5 text-white" aria-hidden="true" />
            </span>
            <span className="min-w-0">
              <span className="block truncate text-body font-semibold text-ink">ShopEasy</span>
              <span className="hidden truncate text-caption text-ink-subtle sm:block">
                Curated everyday essentials
              </span>
            </span>
          </Link>

          <div className="flex items-center gap-2">
            {isSignedIn ? (
              <Link
                to={isAdmin ? "/admin/products" : "/user/products"}
                className="inline-flex h-10 items-center gap-2 rounded-field bg-accent px-4 text-label font-medium text-white shadow-panel transition-colors hover:bg-accent/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-soft focus-visible:ring-offset-2 focus-visible:ring-offset-surface-1"
              >
                {isAdmin ? (
                  <LayoutDashboard className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <ShoppingBag className="h-4 w-4" aria-hidden="true" />
                )}
                {isAdmin ? "Admin console" : "Continue shopping"}
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="inline-flex h-10 items-center rounded-field border border-white/10 bg-surface-2/70 px-3 text-label font-medium text-ink transition-colors hover:bg-surface-3/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-soft"
                >
                  Login
                </Link>
                <Link
                  to="/register"
                  className="inline-flex h-10 items-center rounded-field bg-accent px-4 text-label font-medium text-white shadow-panel transition-colors hover:bg-accent/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-soft"
                >
                  Register
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1400px] px-4 pb-16 pt-10 sm:px-6 lg:px-8">
        {/* ---------------- hero ---------------- */}
        <section className="grid grid-cols-1 items-center gap-10 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
          <div>
            <p className="inline-flex items-center gap-1.5 rounded-pill border border-white/10 bg-surface-2/60 px-3 py-1 text-caption font-medium text-ink-muted">
              <Sparkles className="h-3.5 w-3.5 text-accent-secondary" aria-hidden="true" />
              Full-stack demo storefront
            </p>
            <h1 className="mt-5 text-display-xl font-semibold leading-tight text-ink">
              Everyday essentials,
              <br className="hidden sm:block" /> thoughtfully curated.
            </h1>
            <p className="mt-4 max-w-xl text-body text-ink-muted">
              Browse a live catalogue, check out through a simulated payment gateway and
              keep every invoice. Sign in to place an order and follow it from your history.
            </p>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              {isSignedIn ? (
                <Link
                  to={isAdmin ? "/admin/products" : "/user/products"}
                  className="inline-flex h-12 items-center justify-center gap-2 rounded-field bg-accent px-6 text-body font-medium text-white shadow-panel transition-colors hover:bg-accent/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-soft focus-visible:ring-offset-2 focus-visible:ring-offset-surface-1"
                >
                  {isAdmin ? "Open the admin console" : "Continue to the catalogue"}
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              ) : (
                <>
                  <Link
                    to="/login"
                    className="inline-flex h-12 items-center justify-center gap-2 rounded-field bg-accent px-6 text-body font-medium text-white shadow-panel transition-colors hover:bg-accent/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-soft focus-visible:ring-offset-2 focus-visible:ring-offset-surface-1"
                  >
                    Sign in to shop
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                  <Link
                    to="/register"
                    className="inline-flex h-12 items-center justify-center rounded-field border border-white/10 bg-surface-2/70 px-6 text-body font-medium text-ink transition-colors hover:bg-surface-3/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-soft focus-visible:ring-offset-2 focus-visible:ring-offset-surface-1"
                  >
                    Create an account
                  </Link>
                </>
              )}
            </div>

            <dl className="mt-10 grid grid-cols-3 gap-4 border-t border-white/[0.06] pt-6">
              <div>
                <dt className="text-caption uppercase tracking-wide text-ink-subtle">Catalogue</dt>
                <dd className="mt-1 text-h3 font-semibold text-ink">Live API</dd>
              </div>
              <div>
                <dt className="text-caption uppercase tracking-wide text-ink-subtle">Payments</dt>
                <dd className="mt-1 text-h3 font-semibold text-ink">Simulated</dd>
              </div>
              <div>
                <dt className="text-caption uppercase tracking-wide text-ink-subtle">Currency</dt>
                <dd className="mt-1 text-h3 font-semibold text-ink">INR ₹</dd>
              </div>
            </dl>
          </div>

          {/* Decorative depth only — no product data is invented here. */}
          <div aria-hidden="true" className="relative hidden lg:block">
            <div className="absolute -left-6 top-6 h-64 w-64 rounded-full bg-accent/20 blur-3xl" />
            <div className="absolute -right-4 bottom-0 h-64 w-64 rounded-full bg-accent-secondary/10 blur-3xl" />
            <div className="relative space-y-3 rounded-slab border border-white/10 bg-surface-1/70 p-5 shadow-lift backdrop-blur-glass">
              {["Live inventory", "Server-side pricing", "Invoice on payment"].map((label) => (
                <div
                  key={label}
                  className="flex items-center justify-between rounded-card border border-white/[0.06] bg-surface-2/70 px-4 py-3"
                >
                  <span className="text-label text-ink">{label}</span>
                  <Badge tone="success">Ready</Badge>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ---------------- highlights ---------------- */}
        <section aria-labelledby="home-highlights" className="mt-16">
          <h2 id="home-highlights" className="text-h2 font-semibold text-ink">
            Why this storefront
          </h2>
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
            {HIGHLIGHTS.map((item) => {
              const Icon = item.icon;
              return (
                <Card key={item.title} padding="lg">
                  <span className="grid h-10 w-10 place-items-center rounded-field bg-accent/15 text-accent-soft">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <p className="mt-4 text-h3 font-semibold text-ink">{item.title}</p>
                  <p className="mt-1.5 text-label text-ink-muted">{item.text}</p>
                </Card>
              );
            })}
          </div>
        </section>

        {/* ---------------- live featured products ---------------- */}
        <section aria-label="Featured products" className="mt-16">
          <SectionHeader
            level={2}
            eyebrow="From the catalogue"
            title="Featured products"
            description="Read live from the public product API — the same data customers see after signing in."
            actions={
              !isSignedIn && (
                <Link
                  to="/login"
                  className="inline-flex items-center gap-1.5 rounded-field text-label font-medium text-accent-soft transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-soft"
                >
                  Sign in for the full catalogue
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              )
            }
          />

          {loading ? (
            <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {[...Array(3)].map((_, i) => (
                <Skeleton key={i} className="h-56 w-full rounded-card" />
              ))}
              <p className="sr-only" role="status">
                Loading featured products
              </p>
            </div>
          ) : failed ? (
            <p className="mt-5 rounded-card border border-white/[0.06] bg-surface-1 px-4 py-6 text-center text-label text-ink-muted">
              Featured products are unavailable right now. You can still sign in to browse
              the catalogue.
            </p>
          ) : products.length === 0 ? (
            <p className="mt-5 rounded-card border border-white/[0.06] bg-surface-1 px-4 py-6 text-center text-label text-ink-muted">
              The catalogue is empty right now.
            </p>
          ) : (
            <ul className="mt-5 grid list-none grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {products.map((product) => (
                <Card as="li" key={product.id} padding="none" className="overflow-hidden">
                  {product.imageUrl ? (
                    <img
                      src={product.imageUrl}
                      alt={product.name}
                      className="h-40 w-full object-cover"
                      onError={(e) => {
                        e.target.style.display = "none";
                      }}
                    />
                  ) : (
                    <div className="flex h-40 w-full items-center justify-center bg-surface-inset text-ink-subtle">
                      <ImageOff className="h-6 w-6" aria-hidden="true" />
                      <span className="sr-only">No image</span>
                    </div>
                  )}
                  <div className="p-4">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="min-w-0 text-h3 font-semibold text-ink">{product.name}</h3>
                      {product.category && (
                        <Badge tone="neutral" className="shrink-0">
                          {product.category}
                        </Badge>
                      )}
                    </div>
                    <p className="mt-1.5 line-clamp-2 text-label text-ink-muted">
                      {product.description || "No description available"}
                    </p>
                    <div className="mt-3 flex items-end justify-between gap-3">
                      <p className="text-h3 font-semibold text-ink">{formatINR(product.price)}</p>
                      <Badge tone={product.stockQuantity > 0 ? "success" : "danger"}>
                        {product.stockQuantity > 0
                          ? `${product.stockQuantity} in stock`
                          : "Out of stock"}
                      </Badge>
                    </div>
                  </div>
                </Card>
              ))}
            </ul>
          )}
        </section>

        {/* ---------------- closing CTA ---------------- */}
        <section className="mt-16 rounded-slab border border-white/10 bg-surface-1/70 p-8 text-center shadow-panel backdrop-blur-glass">
          <h2 className="text-h2 font-semibold text-ink">
            {isSignedIn ? "Ready when you are" : "Create an account to start ordering"}
          </h2>
          <p className="mx-auto mt-2 max-w-xl text-label text-ink-muted">
            Orders, payments and invoices live behind the sign-in wall, where each customer
            only ever sees their own data.
          </p>
          <div className="mt-6 flex flex-col items-center justify-center gap-3 sm:flex-row">
            {isSignedIn ? (
              <Link
                to={isAdmin ? "/admin/products" : "/user/products"}
                className="inline-flex h-11 items-center justify-center rounded-field bg-accent px-5 text-body font-medium text-white shadow-panel transition-colors hover:bg-accent/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-soft"
              >
                {isAdmin ? "Open the admin console" : "Go to the catalogue"}
              </Link>
            ) : (
              <>
                <Link
                  to="/register"
                  className="inline-flex h-11 items-center justify-center rounded-field bg-accent px-5 text-body font-medium text-white shadow-panel transition-colors hover:bg-accent/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-soft"
                >
                  Create an account
                </Link>
                <Link
                  to="/login"
                  className="inline-flex h-11 items-center justify-center rounded-field border border-white/10 bg-surface-2/70 px-5 text-body font-medium text-ink transition-colors hover:bg-surface-3/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-soft"
                >
                  I already have one
                </Link>
              </>
            )}
          </div>
        </section>
      </main>

      <footer className="border-t border-white/[0.06] bg-surface-0/60">
        <div className="mx-auto flex max-w-[1400px] flex-col gap-3 px-4 py-8 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <div className="flex items-center gap-2.5">
            <span className="grid h-8 w-8 place-items-center rounded-field bg-gradient-to-br from-accent to-accent-secondary">
              <Store className="h-4 w-4 text-white" aria-hidden="true" />
            </span>
            <span className="text-body font-semibold text-ink">ShopEasy</span>
          </div>
          <p className="text-caption text-ink-subtle">
            Demo storefront — payments are simulated and demo data resets when the backend
            restarts.
          </p>
        </div>
      </footer>
    </div>
  );
}
