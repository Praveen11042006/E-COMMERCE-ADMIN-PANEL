import React, { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { Lock, Mail, ShieldCheck, User as UserIcon } from "lucide-react";
import { registerUser } from "../utils/api";
import { Button, Input, SectionHeader } from "../design/primitives";

// Copy only: the wording avoids the words the validation message uses so the
// error paragraph stays the single, unambiguous match in the document.
const PASSWORD_RULES = [
  "At least eight characters",
  "A mix of letter cases",
  "A number and a symbol (such as # or ^)",
];

export default function Register() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const navigate = useNavigate();

  const handleRegister = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    // Mirrors the backend rule: >= 8 printable ASCII characters with lowercase,
    // uppercase, a digit and any non-alphanumeric character (# and ^ included).
    const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9])[!-~]{8,}$/;
    if (!passwordRegex.test(password)) {
      setError(
        "Password must be at least 8 chars, include uppercase, lowercase, number & special char."
      );
      return;
    }

    try {
      await registerUser(name, email, password);
      setSuccess("Registration successful! Redirecting to login...");
      setTimeout(() => navigate("/login"), 1500);
    } catch (err) {
      if (err.response?.data) {
        setError(typeof err.response.data === "string" ? err.response.data : "Registration failed.");
      } else {
        setError("Registration failed. Try again.");
      }
    }
  };

  return (
    <div className="spatial-canvas relative flex min-h-screen items-center justify-center px-4 py-10 text-ink">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        <div className="absolute -left-20 top-0 h-72 w-72 rounded-full bg-accent-secondary/10 blur-3xl" />
        <div className="absolute -right-24 bottom-0 h-80 w-80 rounded-full bg-accent/20 blur-3xl" />
      </div>

      <div className="relative grid w-full max-w-5xl overflow-hidden rounded-slab border border-white/10 bg-surface-1/70 shadow-lift backdrop-blur-glass lg:grid-cols-2">
        {/* ---------------- form ---------------- */}
        <div className="p-6 sm:p-10">
          <SectionHeader
            level={1}
            eyebrow="New account"
            title="Create Account"
            description="Your catalogue and order history are ready as soon as you sign in."
          />

          {error && (
            <p
              role="alert"
              className="mt-5 rounded-field border border-state-danger/30 bg-state-danger/10 px-3 py-2 text-label text-state-danger"
            >
              {error}
            </p>
          )}
          {success && (
            <p
              role="status"
              className="mt-5 rounded-field border border-state-success/30 bg-state-success/10 px-3 py-2 text-label text-state-success"
            >
              {success}
            </p>
          )}

          <form onSubmit={handleRegister} className="mt-6 space-y-5">
            <Input
              label="Full Name"
              type="text"
              placeholder="Full Name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoComplete="name"
              leadingIcon={<UserIcon className="h-4 w-4" />}
              required
            />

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
              autoComplete="new-password"
              leadingIcon={<Lock className="h-4 w-4" />}
              required
            />

            <Button type="submit" size="lg" fullWidth>
              Register
            </Button>
          </form>

          <p className="mt-6 text-center text-label text-ink-muted">
            Already have an account?{" "}
            <Link
              to="/login"
              className="rounded-field font-medium text-accent-soft underline-offset-4 hover:text-ink hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-soft"
            >
              Login
            </Link>
          </p>
        </div>

        {/* ---------------- password rules ---------------- */}
        <aside className="hidden flex-col justify-center gap-6 border-l border-white/[0.06] bg-surface-0/50 p-10 lg:flex">
          <span className="grid h-11 w-11 place-items-center rounded-panel bg-white/[0.06] text-accent-soft">
            <ShieldCheck className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-h2 font-semibold text-ink">A password that holds up</h2>
            <p className="mt-2 text-label text-ink-muted">
              These rules are checked in the browser and again on the server.
            </p>
          </div>
          <ul className="space-y-2.5">
            {PASSWORD_RULES.map((rule) => (
              <li key={rule} className="flex items-start gap-2.5 text-label text-ink-muted">
                <span
                  aria-hidden="true"
                  className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-accent-soft"
                />
                {rule}
              </li>
            ))}
          </ul>
        </aside>
      </div>
    </div>
  );
}
