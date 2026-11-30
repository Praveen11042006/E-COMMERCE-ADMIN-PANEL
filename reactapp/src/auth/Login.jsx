import React, { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { Lock, Mail, ShieldCheck, Sparkles, Store } from "lucide-react";
import { loginUser } from "../utils/api";
import { useCart } from "../cart/cartContext";
import { Button, Input, SectionHeader } from "../design/primitives";

const HIGHLIGHTS = [
  "Server-side catalogue with instant search and filters",
  "Mock payments with a real invoice hand-off",
  "Order history with stored payment states",
];

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const navigate = useNavigate();
  // The provider owns the cart, so clearing must go through it — wiping storage
  // alone would leave the previous session's lines in React state (and in the
  // header badge) after a sign-in that followed an abnormal session end.
  const cart = useCart();

  const handleLogin = async (e) => {
    e.preventDefault();
    try {
      const data = await loginUser(email, password);

      // Save token, role, and userId to localStorage
      localStorage.setItem("token", data.token);
      localStorage.setItem("role", data.role);
      localStorage.setItem("userId", data.userId);

      // Account isolation: a new sign-in never inherits a previous session's
      // cart, even when the previous session ended without pressing Logout.
      // clearCart() resets the in-memory state AND the persisted payload.
      cart.clearCart();

      // Redirect based on role
      if (data.role === "ADMIN") {
        navigate("/admin/products");
      } else if (data.role === "USER") {
        navigate("/user");
      } else {
        setError("Unknown role. Contact support.");
      }
    } catch (err) {
      // Surface the backend message (e.g. inactive-account rejection) when available.
      const message = err.response?.data?.message;
      setError(message || "Invalid credentials. Try again.");
    }
  };

  return (
    <div className="spatial-canvas relative flex min-h-screen items-center justify-center px-4 py-10 text-ink">
      {/* Restrained depth: two soft accent blooms behind the card. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        <div className="absolute -left-24 top-0 h-72 w-72 rounded-full bg-accent/20 blur-3xl" />
        <div className="absolute -right-16 bottom-0 h-80 w-80 rounded-full bg-accent-secondary/10 blur-3xl" />
      </div>

      <div className="relative grid w-full max-w-5xl overflow-hidden rounded-slab border border-white/10 bg-surface-1/70 shadow-lift backdrop-blur-glass lg:grid-cols-2">
        {/* ---------------- brand panel (desktop only) ---------------- */}
        <aside className="hidden flex-col justify-between gap-10 border-r border-white/[0.06] bg-surface-0/50 p-10 lg:flex">
          <div>
            <div className="flex items-center gap-2.5">
              <span className="grid h-10 w-10 place-items-center rounded-field bg-gradient-to-br from-accent to-accent-secondary shadow-panel">
                <Store className="h-5 w-5 text-white" aria-hidden="true" />
              </span>
              <div>
                <p className="text-body font-semibold text-ink">ShopEasy</p>
                <p className="text-caption text-ink-subtle">
                  Curated everyday essentials
                </p>
              </div>
            </div>

            <h2 className="mt-10 text-display font-semibold leading-tight text-ink">
              Your storefront,
              <br />
              ready when you are.
            </h2>
            <p className="mt-3 max-w-sm text-label text-ink-muted">
              Sign in to browse the catalogue, place orders and follow every
              payment through to its invoice.
            </p>

            <ul className="mt-8 space-y-3">
              {HIGHLIGHTS.map((item) => (
                <li key={item} className="flex items-start gap-2.5 text-label text-ink-muted">
                  <ShieldCheck
                    className="mt-0.5 h-4 w-4 shrink-0 text-state-success"
                    aria-hidden="true"
                  />
                  {item}
                </li>
              ))}
            </ul>
          </div>

          <p className="flex items-center gap-2 text-caption text-ink-subtle">
            <Sparkles className="h-3.5 w-3.5 text-accent-soft" aria-hidden="true" />
            Demo storefront — payments are simulated.
          </p>
        </aside>

        {/* ---------------- form ---------------- */}
        <div className="p-6 sm:p-10">
          <div className="mb-8 flex items-center gap-2.5 lg:hidden">
            <span className="grid h-9 w-9 place-items-center rounded-field bg-gradient-to-br from-accent to-accent-secondary">
              <Store className="h-4 w-4 text-white" aria-hidden="true" />
            </span>
            <span className="text-body font-semibold text-ink">ShopEasy</span>
          </div>

          <SectionHeader
            level={1}
            eyebrow="Account"
            title="Login"
            description="Enter your credentials to continue."
          />

          {error && (
            <p
              role="alert"
              className="mt-5 rounded-field border border-state-danger/30 bg-state-danger/10 px-3 py-2 text-label text-state-danger"
            >
              {error}
            </p>
          )}

          <form onSubmit={handleLogin} className="mt-6 space-y-5">
            <Input
              label="Email"
              type="email"
              placeholder="Email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              leadingIcon={<Mail className="h-4 w-4" />}
              required
            />

            <Input
              label="Password"
              type="password"
              placeholder="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              leadingIcon={<Lock className="h-4 w-4" />}
              required
            />

            <Button type="submit" size="lg" fullWidth>
              Login
            </Button>
          </form>

          <p className="mt-6 text-center text-label text-ink-muted">
            Don’t have an account?{" "}
            <Link
              to="/register"
              className="rounded-field font-medium text-accent-soft underline-offset-4 hover:text-ink hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-soft"
            >
              Register
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
