// components/Profile.jsx
import React, { useEffect, useState } from "react";
import { getCurrentUser } from "../utils/api";
import { useNavigate } from "react-router-dom";
import { LogOut, Mail, Shield, User as UserIcon } from "lucide-react";
import { useCart } from "../cart/cartContext";
import {
  Badge,
  Button,
  ErrorState,
  Panel,
  SectionHeader,
  Spinner,
} from "../design/primitives";

export default function Profile({ headingLevel = 2 }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const navigate = useNavigate();
  const cart = useCart();

  useEffect(() => {
    const fetchUser = async () => {
      try {
        // /auth/me resolves the user from the JWT — works for both ADMIN and USER.
        const response = await getCurrentUser();
        setUser(response.data);
      } catch {
        setError("Failed to fetch user details");
      } finally {
        setLoading(false);
      }
    };

    fetchUser();
  }, []);

  const handleLogout = () => {
    // Same session teardown as StoreShell: the shared cart belongs to the
    // signed-in customer, so it is cleared (state + storage) on either logout.
    cart.clearCart();

    localStorage.removeItem("token");
    localStorage.removeItem("role");
    localStorage.removeItem("userId");
    localStorage.removeItem("userName");
    localStorage.removeItem("userEmail");

    navigate("/login");
  };

  if (loading) {
    return (
      <div className="flex min-h-[20rem] items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <Spinner size="lg" label="" />
          <p className="text-label text-ink-muted">Loading profile...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return <ErrorState title="Profile unavailable" message={error} className="mt-8" />;
  }

  const fields = [
    { label: "Name", value: user.name, icon: UserIcon },
    { label: "Email", value: user.email, icon: Mail },
    {
      label: "Role",
      value: <span className="capitalize">{user.role.toLowerCase()}</span>,
      icon: Shield,
    },
    { label: "User ID", value: user.id, icon: UserIcon },
    { label: "Created At", value: new Date(user.createdAt).toLocaleString() },
    ...(user.lastLogin
      ? [{ label: "Last Login", value: new Date(user.lastLogin).toLocaleString() }]
      : []),
  ];

  return (
    <div className="mx-auto w-full max-w-4xl space-y-6">
      <SectionHeader
        level={headingLevel}
        titleClassName="!text-h1"
        eyebrow="Account"
        title="Profile"
        description="Your signed-in account details."
        actions={
          <Button variant="danger" size="sm" onClick={handleLogout}>
            <LogOut className="h-4 w-4" aria-hidden="true" />
            Logout
          </Button>
        }
      />

      <Panel glass>
        <div className="mb-5 flex items-center gap-3">
          <span
            aria-hidden="true"
            className="grid h-12 w-12 place-items-center rounded-pill bg-gradient-to-br from-accent to-accent-secondary text-body font-bold text-white"
          >
            {String(user.name || "?").charAt(0).toUpperCase()}
          </span>
          <div className="min-w-0">
            <p className="truncate text-h3 font-semibold text-ink">{user.name}</p>
            <p className="truncate text-label text-ink-muted">{user.email}</p>
          </div>
          {user.role && (
            <span className="ml-auto">
              <Badge tone="accent" uppercase size="md">
                {user.role}
              </Badge>
            </span>
          )}
        </div>

        <dl className="grid grid-cols-1 gap-4 border-t border-white/[0.06] pt-5 md:grid-cols-2">
          {fields.map(({ label, value, icon: Icon }) => (
            <div key={label}>
              <dt className="mb-1 flex items-center gap-1.5 text-caption font-medium uppercase tracking-wide text-ink-subtle">
                {Icon && <Icon className="h-3.5 w-3.5" aria-hidden="true" />}
                {label}
              </dt>
              <dd className="rounded-field border border-white/[0.06] bg-surface-inset/60 px-3 py-2 text-label text-ink">
                {value}
              </dd>
            </div>
          ))}
        </dl>
      </Panel>
    </div>
  );
}
