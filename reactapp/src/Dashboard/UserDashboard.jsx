import React from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import { Package, ShoppingCart, Plus, ShoppingBag } from "lucide-react";

import StoreShell from "../design/layout/StoreShell.jsx";
import UserProductList from "../UserComponents/UserProductList.jsx";
import ProductDetails from "../UserComponents/ProductDetails.jsx";
import UserOrderList from "../UserComponents/UserOrderList.jsx";
import PlaceOrder from "../UserComponents/PlaceOrder.jsx";
import Profile from "../components/Profile.jsx";

// The three original destinations plus a cart entry that deep-links to the
// existing checkout route (no separate cart page is introduced).
const NAV_ITEMS = [
  { to: "/user/products", icon: Package, label: "Browse Products", end: true },
  { to: "/user/orders", icon: ShoppingCart, label: "My Orders" },
  { to: "/user/place-order", icon: Plus, label: "Place Order" },
  { to: "/user/place-order", icon: ShoppingBag, label: "Cart", cartBadge: true },
];

const UserDashboard = () => {
  const name = localStorage.getItem("userName") || "Customer";

  return (
  <StoreShell navItems={NAV_ITEMS}>
    {/* Greeting kept from the previous layout: it opened every customer page. */}
    <div className="mb-5">
      <p className="text-caption font-semibold uppercase text-accent-soft">
        Welcome back
      </p>
      <h1 className="text-h1 font-semibold text-ink">Welcome, {name}!</h1>
    </div>

    <Routes>
      <Route index element={<Navigate to="products" replace />} />
      <Route path="products" element={<UserProductList />} />
      <Route path="products/:id" element={<ProductDetails />} />
      <Route path="orders" element={<UserOrderList />} />
      <Route path="place-order" element={<PlaceOrder />} />
      <Route path="profile" element={<Profile />} />
    </Routes>
  </StoreShell>
  );
};

export default UserDashboard;
