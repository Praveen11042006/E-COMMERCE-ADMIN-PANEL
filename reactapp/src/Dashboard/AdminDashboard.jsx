import React from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import {
  Package,
  Plus,
  ShoppingCart,
  FileText,
  BarChart3,
  Users,
  Brain,
  Ticket,
} from "lucide-react";

import AdminShell from "../design/layout/AdminShell.jsx";
import ProductList from "../components/ProductList.jsx";
import ProductForm from "../components/ProductForm.jsx";
import OrderList from "../components/OrderList.jsx";
import CreateOrder from "../components/CreateOrder.jsx";
import OrderDetails from "../components/OrderDetails.jsx";
import Analytics from "../components/Analytics.jsx";
import Insights from "../components/Insights.jsx";
import Profile from "../components/Profile.jsx";
import UserList from "../components/UserList.jsx";
import UserDetails from "../components/UserDetails.jsx";
import CouponList from "../components/CouponList.jsx";

// Destinations are unchanged from the previous top navigation; only the
// chrome around them is new. Order here drives the sidebar order.
const NAV_ITEMS = [
  { to: "/admin/products", icon: Package, label: "Products", end: true },
  { to: "/admin/products/new", icon: Plus, label: "Add Product" },
  { to: "/admin/orders", icon: ShoppingCart, label: "Orders" },
  { to: "/admin/orders/new", icon: FileText, label: "Create Order" },
  { to: "/admin/users", icon: Users, label: "Users" },
  { to: "/admin/coupons", icon: Ticket, label: "Coupons" },
  { to: "/admin/analytics", icon: BarChart3, label: "Analytics" },
  { to: "/admin/insights", icon: Brain, label: "Insights" },
];

const AdminDashboard = () => (
  <AdminShell navItems={NAV_ITEMS} areaLabel="Commerce operations">
    <Routes>
      <Route index element={<Navigate to="products" replace />} />

      {/* Products */}
      <Route path="products" element={<ProductList />} />
      <Route path="products/new" element={<ProductForm />} />

      {/* Orders */}
      <Route path="orders">
        <Route index element={<OrderList />} />
        <Route path=":id" element={<OrderDetails />} />
        <Route path="new" element={<CreateOrder />} />
      </Route>

      {/* Users */}
      <Route path="users">
        <Route index element={<UserList />} />
        <Route path=":id" element={<UserDetails />} />
      </Route>

      {/* Coupons */}
      <Route path="coupons" element={<CouponList />} />

      {/* Analytics / ML insights */}
      <Route path="analytics" element={<Analytics />} />
      <Route path="insights" element={<Insights />} />

      {/* Profile — the admin shell has no other heading, so this page owns the h1. */}
      <Route path="profile" element={<Profile headingLevel={1} />} />
    </Routes>
  </AdminShell>
);

export default AdminDashboard;
