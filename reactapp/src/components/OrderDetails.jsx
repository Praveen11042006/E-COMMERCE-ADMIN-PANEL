import React, { useEffect, useState, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import {
  getOrder,
  updateOrderStatus,
  deleteOrder,
  fetchPaymentsForOrder,
  payOrder,
  fetchInvoice,
} from "../utils/api";
import {
  Package,
  Truck,
  CheckCircle,
  Trash2,
  ArrowLeft,
  Save,
  User,
  Mail,
  MapPin,
  Calendar,
  Clock,
  AlertCircle,
  FileText,
  RefreshCw,
  Download,
  Printer,
  X,
  ShoppingCart,
  CreditCard,
  Archive,
  Settings,
} from "lucide-react";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  IconButton,
  Modal,
  Panel,
  SectionHeader,
  Spinner,
  StatusPill,
} from "../design/primitives";
import { formatCurrency } from "../design/lib/format";
import { cn } from "../design/lib/cn";

/** Two-decimal rupee amounts, matching the values this page always rendered. */
const money = (value) =>
  formatCurrency(value, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export default function OrderDetails({ orderId: propOrderId, onBack }) {
  const params = useParams();
  const navigate = useNavigate();
  const orderId = propOrderId ?? params.id;

  // State management
  const [order, setOrder] = useState(null);
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [successMessage, setSuccessMessage] = useState("");

  // Phase 13B: payment + invoice data come from the real /api/payments endpoints.
  const [payments, setPayments] = useState([]);
  const [paymentLoading, setPaymentLoading] = useState(false);
  const [paying, setPaying] = useState(false);
  const [invoice, setInvoice] = useState(null);
  const [invoiceLoading, setInvoiceLoading] = useState(false);

  // Helper: accept axios response or plain object
  const extractData = useCallback((resp) => {
    if (!resp) return resp;
    if (resp.data !== undefined) return resp.data;
    return resp;
  }, []);

  // Load order details
  const loadOrder = useCallback(async () => {
    if (!orderId) {
      setError("Order ID is required");
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError("");
      const resp = await getOrder(orderId);
      const data = extractData(resp);

      if (!data) {
        setError("Order not found");
        setOrder(null);
        return;
      }

      // Normalize order data
      const normalizedOrder = {
        ...data,
        orderItems: Array.isArray(data.orderItems) ? data.orderItems : [],
        totalAmount: parseFloat(data.totalAmount) || 0,
      };

      setOrder(normalizedOrder);
      setStatus(normalizedOrder.status || "PENDING");

      // Payment records are supplementary: a failure here must never hide the order.
      try {
        setPaymentLoading(true);
        const paymentResp = await fetchPaymentsForOrder(orderId);
        setPayments(Array.isArray(paymentResp.data) ? paymentResp.data : []);
      } catch (paymentErr) {
        console.error("loadPayments error", paymentErr);
        setPayments([]);
      } finally {
        setPaymentLoading(false);
      }
    } catch (err) {
      console.error("loadOrder error", err);
      setError("Failed to load order details. Please try again.");
      setOrder(null);
    } finally {
      setLoading(false);
    }
  }, [orderId, extractData]);

  // Initial load
  useEffect(() => {
    loadOrder();
  }, [loadOrder]);

  // Auto-clear messages
  useEffect(() => {
    if (successMessage) {
      const timer = setTimeout(() => setSuccessMessage(""), 4000);
      return () => clearTimeout(timer);
    }
  }, [successMessage]);

  useEffect(() => {
    if (error) {
      const timer = setTimeout(() => setError(""), 6000);
      return () => clearTimeout(timer);
    }
  }, [error]);

  // Handle status update
  const handleSave = async () => {
    if (!orderId || status === order?.status) return;

    try {
      setSaving(true);
      await updateOrderStatus(orderId, status);

      // Update local state
      setOrder((prev) => (prev ? { ...prev, status } : prev));
      setSuccessMessage(`Order status updated to ${status} successfully`);
    } catch (err) {
      console.error("updateOrderStatus error", err);
      setError("Failed to update order status. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  // Handle order deletion
  const handleDelete = async () => {
    if (!window.confirm("Are you sure you want to delete this order? This action cannot be undone.")) {
      return;
    }

    try {
      setSaving(true);
      await deleteOrder(orderId);
      setSuccessMessage("Order deleted successfully");

      // Navigate back after short delay to show message
      setTimeout(() => {
        if (onBack) onBack();
        else navigate("/orders");
      }, 1500);
    } catch (err) {
      console.error("deleteOrder error", err);
      setError("Failed to delete order. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  // Mock payment: the backend derives the amount from the order and has no gateway.
  const handlePay = async () => {
    try {
      setPaying(true);
      setError("");
      await payOrder(order.id);
      const paymentResp = await fetchPaymentsForOrder(order.id);
      setPayments(Array.isArray(paymentResp.data) ? paymentResp.data : []);
      setSuccessMessage("Mock payment recorded for this order");
    } catch (err) {
      console.error("payOrder error", err);
      setError(err.response?.data?.message || "Payment could not be completed. Please try again.");
    } finally {
      setPaying(false);
    }
  };

  // Invoice is generated server-side from the stored order and payment.
  const handleInvoice = async () => {
    try {
      setInvoiceLoading(true);
      setError("");
      const resp = await fetchInvoice(order.id);
      setInvoice(resp.data);
    } catch (err) {
      console.error("fetchInvoice error", err);
      setError(err.response?.data?.message || "Invoice could not be loaded. Please try again.");
    } finally {
      setInvoiceLoading(false);
    }
  };

  // Handle back navigation
  const handleBack = useCallback(() => {
    if (onBack) onBack();
    else navigate("/admin/orders");
  }, [onBack, navigate]);

  // Calculate order totals from stored line items. The backend does not model tax or
  // shipping, so neither is displayed (totalAmount is the authoritative payable amount).
  const calculateTotals = useCallback((items) => {
    const subtotal = items.reduce((sum, item) => {
      const price = parseFloat(item.priceAtPurchase || item.price || 0);
      const quantity = parseInt(item.quantity || item.qty || 1);
      return sum + price * quantity;
    }, 0);

    return { subtotal };
  }, []);

  // Print order
  const handlePrint = () => {
    window.print();
    setSuccessMessage("Print dialog opened");
  };

  // Export order details
  const handleExport = () => {
    if (!order) return;

    const orderData = {
      orderId: order.id,
      customerName: order.customerName,
      customerEmail: order.customerEmail,
      status: order.status,
      totalAmount: order.totalAmount,
      orderDate: order.orderDate,
      items: order.orderItems?.map((item) => ({
        product: item.product?.name || "Product",
        quantity: item.quantity || 1,
        price: item.priceAtPurchase || item.price || 0,
      })),
    };

    const dataStr = JSON.stringify(orderData, null, 2);
    const dataBlob = new Blob([dataStr], { type: "application/json" });
    const url = URL.createObjectURL(dataBlob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `order-${order.id}-details.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setSuccessMessage("Order details exported successfully");
  };

  // Quick status change handlers
  const handleQuickStatusChange = async (newStatus) => {
    if (newStatus === order?.status) return;
    setStatus(newStatus);

    try {
      setSaving(true);
      await updateOrderStatus(orderId, newStatus);
      setOrder((prev) => (prev ? { ...prev, status: newStatus } : prev));
      setSuccessMessage(`Order status updated to ${newStatus} successfully`);
    } catch (err) {
      console.error("Quick status update error", err);
      setError("Failed to update order status. Please try again.");
      setStatus(order?.status || ""); // Revert on error
    } finally {
      setSaving(false);
    }
  };

  // Loading state
  if (loading) {
    return (
      <div className="flex min-h-[24rem] items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <Spinner size="lg" label="" />
          <p className="text-label text-ink-muted">Loading order details...</p>
          <p className="text-caption text-ink-subtle">
            Please wait while we fetch the information
          </p>
        </div>
      </div>
    );
  }

  // Error state
  if (error && !order) {
    return (
      <div className="space-y-4">
        <ErrorState
          title="Order Not Found"
          message={error}
          onRetry={loadOrder}
          retryLabel="Try Again"
          className="mx-auto mt-10 max-w-xl"
        />
        <div className="flex justify-center">
          <Button variant="secondary" onClick={handleBack}>
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to Orders
          </Button>
        </div>
      </div>
    );
  }

  // No order state
  if (!order) {
    return (
      <div className="space-y-4">
        <Panel className="mx-auto mt-10 max-w-xl">
          <EmptyState
            icon={Package}
            title="Order Not Available"
            description="The requested order could not be found."
            action={
              <Button variant="secondary" onClick={handleBack}>
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                Back to Orders
              </Button>
            }
          />
        </Panel>
      </div>
    );
  }

  const items = order.orderItems || [];
  const totals = calculateTotals(items);
  const latestPayment =
    [...payments].sort((a, b) => (a.id || 0) - (b.id || 0)).slice(-1)[0] || null;
  const hasSuccessfulPayment = payments.some((p) => p.status === "SUCCESS");

  const labelText = "text-caption font-medium uppercase tracking-wide text-ink-subtle";
  const valueText = "text-label font-medium text-ink";
  const thClass =
    "whitespace-nowrap px-4 py-3 text-left text-caption font-semibold uppercase tracking-wide text-ink-subtle";

  return (
    <div className="space-y-6">
      <SectionHeader
        level={1}
        eyebrow="Orders"
        title="Order Details"
        description={`#${order.id}`}
        actions={
          <>
            <Button variant="ghost" size="sm" onClick={handleBack} aria-label="Back to orders">
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Back
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={loadOrder}
              disabled={loading || saving}
            >
              <RefreshCw
                className={cn("h-4 w-4", loading && "animate-spin motion-reduce:animate-none")}
                aria-hidden="true"
              />
              Refresh
            </Button>
            <Button variant="secondary" size="sm" onClick={handlePrint}>
              <Printer className="h-4 w-4" aria-hidden="true" />
              Print
            </Button>
            <Button size="sm" onClick={handleExport}>
              <Download className="h-4 w-4" aria-hidden="true" />
              Export
            </Button>
          </>
        }
      />

      {/* Messages */}
      {successMessage && (
        <div
          role="status"
          className="flex items-center gap-3 rounded-card border border-state-success/30 bg-state-success/10 px-4 py-3 text-state-success"
        >
          <CheckCircle className="h-5 w-5 shrink-0" aria-hidden="true" />
          <span className="text-label font-medium">{successMessage}</span>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex items-center gap-3 rounded-card border border-state-danger/30 bg-state-danger/10 px-4 py-3 text-state-danger"
        >
          <AlertCircle className="h-5 w-5 shrink-0" aria-hidden="true" />
          <span className="text-label font-medium">{error}</span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Main Order Details */}
        <div className="space-y-6 lg:col-span-2">
          {/* Order Header */}
          <Panel>
            <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
              <div className="min-w-0">
                <h2 className="mb-2 text-h2 font-semibold text-ink">Order #{order.id}</h2>
                <div className="flex flex-wrap items-center gap-3">
                  <StatusPill status={order.status} size="md" />
                  <div className="flex items-center gap-2 text-ink-muted">
                    <Calendar className="h-4 w-4" aria-hidden="true" />
                    <span className="text-label">
                      {order.orderDate
                        ? new Date(order.orderDate).toLocaleDateString("en-GB", {
                            year: "numeric",
                            month: "long",
                            day: "numeric",
                            hour: "2-digit",
                            minute: "2-digit",
                          })
                        : "—"}
                    </span>
                  </div>
                </div>
              </div>
              <div className="text-right">
                <p className="text-h1 font-semibold text-state-success">
                  {money(order.totalAmount)}
                </p>
                <p className="text-label text-ink-muted">{items.length} items</p>
              </div>
            </div>

            {/* Customer Information */}
            <div className="grid grid-cols-1 gap-6 border-t border-white/[0.06] pt-6 md:grid-cols-2">
              <div>
                <h3 className="mb-4 flex items-center gap-2 text-h3 font-semibold text-ink">
                  <User className="h-5 w-5 text-accent-soft" aria-hidden="true" />
                  Customer Information
                </h3>
                <div className="space-y-3">
                  <div className="flex items-center gap-3">
                    <User className="h-4 w-4 text-ink-subtle" aria-hidden="true" />
                    <span className="font-medium text-ink">{order.customerName || "N/A"}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <Mail className="h-4 w-4 text-ink-subtle" aria-hidden="true" />
                    <span className="text-label text-ink-muted">
                      {order.customerEmail || "N/A"}
                    </span>
                  </div>
                </div>
              </div>

              <div>
                <h3 className="mb-4 flex items-center gap-2 text-h3 font-semibold text-ink">
                  <MapPin className="h-5 w-5 text-state-success" aria-hidden="true" />
                  Shipping Information
                </h3>
                <div className="space-y-3">
                  <div className="flex items-start gap-3">
                    <MapPin className="mt-1 h-4 w-4 text-ink-subtle" aria-hidden="true" />
                    <span className="text-label text-ink-muted">
                      {order.shippingAddress || "N/A"}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Payment — real records from /api/payments (mock gateway, no real charge) */}
            <div className="border-t border-white/[0.06] pt-6">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <h3 className="flex items-center gap-2 text-h3 font-semibold text-ink">
                  <CreditCard className="h-5 w-5 text-accent-soft" aria-hidden="true" />
                  Payment
                </h3>
                <span className="text-caption text-ink-subtle">
                  Mock gateway — no real payment is processed
                </span>
              </div>

              {paymentLoading ? (
                <p className="text-label text-ink-muted">Loading payment records...</p>
              ) : payments.length === 0 ? (
                <p className="text-label text-ink-muted">No payment recorded for this order.</p>
              ) : (
                <div className="grid grid-cols-1 gap-3 rounded-field border border-white/[0.06] bg-surface-inset/60 p-4 md:grid-cols-2">
                  <div className="flex items-center gap-3">
                    <span className={labelText}>Status</span>
                    <StatusPill kind="payment" status={latestPayment.status} />
                  </div>
                  <div className="flex items-center gap-3">
                    <span className={labelText}>Method</span>
                    <span className={valueText}>{latestPayment.method || "MOCK"}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className={labelText}>Amount</span>
                    <span className={valueText}>
                      {money(Number(latestPayment.amount || 0))}
                    </span>
                  </div>
                  {latestPayment.invoiceNumber && (
                    <div className="flex items-center gap-3">
                      <span className={labelText}>Invoice</span>
                      <span className="font-mono text-label text-ink">
                        {latestPayment.invoiceNumber}
                      </span>
                    </div>
                  )}
                  {latestPayment.transactionRef && (
                    <div className="flex items-center gap-3 md:col-span-2">
                      <span className={labelText}>Reference</span>
                      <span className="font-mono text-label text-ink-muted">
                        {latestPayment.transactionRef}
                      </span>
                    </div>
                  )}
                </div>
              )}

              <div className="mt-4 flex flex-wrap gap-3">
                {!hasSuccessfulPayment && order.status !== "CANCELLED" && (
                  <Button variant="outline" onClick={handlePay} disabled={paying}>
                    <CreditCard className="h-4 w-4" aria-hidden="true" />
                    {paying ? "Recording..." : "Pay now (mock)"}
                  </Button>
                )}
                <Button variant="secondary" onClick={handleInvoice} disabled={invoiceLoading}>
                  <FileText className="h-4 w-4" aria-hidden="true" />
                  {invoiceLoading ? "Loading..." : "View invoice"}
                </Button>
              </div>
              {hasSuccessfulPayment && (
                <p className="mt-2 text-label text-state-success">
                  This order has a successful (mock) payment.
                </p>
              )}
            </div>
          </Panel>

          {/* Order Items */}
          <Panel title={`Order Items (${items.length})`}>
            {items.length > 0 ? (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[36rem] border-collapse">
                    <thead>
                      <tr className="border-b border-white/[0.06]">
                        <th scope="col" className={thClass}>Product</th>
                        <th scope="col" className={cn(thClass, "text-center")}>ID</th>
                        <th scope="col" className={cn(thClass, "text-center")}>Quantity</th>
                        <th scope="col" className={cn(thClass, "text-right")}>Unit Price</th>
                        <th scope="col" className={cn(thClass, "text-right")}>Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.05]">
                      {items.map((item, index) => {
                        const prod = item.product ?? {};
                        const price = parseFloat(
                          item.priceAtPurchase ?? item.price ?? prod.price ?? 0
                        );
                        const quantity = parseInt(item.quantity ?? item.qty ?? 1);
                        const total = price * quantity;

                        return (
                          <tr
                            key={item.id ?? `item-${index}`}
                            className="transition-colors hover:bg-white/[0.03]"
                          >
                            <td className="px-4 py-4">
                              <p className="font-medium text-ink">{prod.name ?? "Product"}</p>
                              {prod.description && (
                                <p className="text-caption text-ink-subtle">{prod.description}</p>
                              )}
                            </td>
                            <td className="px-4 py-4 text-center">
                              <span className="font-mono text-label text-ink-muted">
                                #{prod.id ?? "N/A"}
                              </span>
                            </td>
                            <td className="px-4 py-4 text-center">
                              <span className="font-medium text-ink">{quantity}</span>
                            </td>
                            <td className="px-4 py-4 text-right">
                              <span className="font-medium text-ink-muted">{money(price)}</span>
                            </td>
                            <td className="px-4 py-4 text-right">
                              <span className="font-semibold text-state-success">
                                {money(total)}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Order Totals */}
                <div className="mt-6 border-t border-white/[0.06] pt-6">
                  <div className="ml-auto max-w-md space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-label text-ink-muted">Subtotal:</span>
                      <span className="font-medium text-ink">{money(totals.subtotal)}</span>
                    </div>
                    {Number(order.discountAmount) > 0 && (
                      <div className="flex items-center justify-between">
                        <span className="text-label text-ink-muted">
                          Discount{order.couponCode ? ` (${order.couponCode})` : ""}:
                        </span>
                        <span className="font-medium text-state-success">
                          -{money(Number(order.discountAmount))}
                        </span>
                      </div>
                    )}
                    <div className="flex items-center justify-between border-t border-white/[0.06] pt-2">
                      <span className="text-h3 font-semibold text-ink">Total:</span>
                      <span className="text-h2 font-semibold text-state-success">
                        {money(order.totalAmount)}
                      </span>
                    </div>
                  </div>
                </div>
              </>
            ) : (
              <EmptyState
                icon={ShoppingCart}
                title="No items in this order."
                compact
              />
            )}
          </Panel>
        </div>

        {/* Sidebar - Actions & Status Management */}
        <div className="space-y-6">
          {/* Status Management */}
          <Panel title="Order Status">
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-3">
                <span className="text-label text-ink-muted">Current Status:</span>
                <StatusPill status={order.status} size="md" />
              </div>

              <div className="space-y-3">
                <label
                  htmlFor="order-status"
                  className="block text-label font-medium text-ink-muted"
                >
                  Update Status:
                </label>
                <select
                  id="order-status"
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                  className="w-full rounded-field border border-white/10 bg-surface-inset/80 px-3 py-2.5 text-body text-ink focus:border-accent-soft focus:outline-none focus:ring-2 focus:ring-accent-soft/30"
                >
                  <option value="PENDING">Pending</option>
                  <option value="SHIPPED">Shipped</option>
                  <option value="DELIVERED">Delivered</option>
                  <option value="CANCELLED">Cancelled</option>
                </select>

                <Button
                  onClick={handleSave}
                  disabled={saving || status === order.status}
                  fullWidth
                >
                  {saving ? (
                    <>
                      <RefreshCw
                        className="h-4 w-4 animate-spin motion-reduce:animate-none"
                        aria-hidden="true"
                      />
                      Updating...
                    </>
                  ) : (
                    <>
                      <Save className="h-4 w-4" aria-hidden="true" />
                      Update Status
                    </>
                  )}
                </Button>
              </div>
            </div>
          </Panel>

          {/* Quick Actions */}
          <Panel title="Quick Actions">
            <div className="space-y-3">
              {order.status === "PENDING" && (
                <Button
                  variant="secondary"
                  fullWidth
                  onClick={() => handleQuickStatusChange("SHIPPED")}
                  disabled={saving}
                >
                  <Truck className="h-4 w-4" aria-hidden="true" />
                  Mark as Shipped
                </Button>
              )}

              {order.status === "SHIPPED" && (
                <Button
                  variant="success"
                  fullWidth
                  onClick={() => handleQuickStatusChange("DELIVERED")}
                  disabled={saving}
                >
                  <CheckCircle className="h-4 w-4" aria-hidden="true" />
                  Mark as Delivered
                </Button>
              )}

              {(order.status === "PENDING" || order.status === "SHIPPED") && (
                <Button
                  variant="ghost"
                  fullWidth
                  onClick={() => {
                    if (window.confirm("Are you sure you want to cancel this order?")) {
                      handleQuickStatusChange("CANCELLED");
                    }
                  }}
                  disabled={saving}
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                  Cancel Order
                </Button>
              )}

              {/* Communication Actions */}
              <div className="border-t border-white/[0.06] pt-3">
                <Button
                  variant="secondary"
                  fullWidth
                  onClick={() => {
                    const subject = `Order Update - ${order.id}`;
                    const body = `Dear ${order.customerName},\n\nYour order ${order.id} status has been updated to: ${order.status}\n\nThank you for your business!`;
                    window.location.href = `mailto:${order.customerEmail}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
                    setSuccessMessage("Email client opened");
                  }}
                >
                  <Mail className="h-4 w-4" aria-hidden="true" />
                  Email Customer
                </Button>
              </div>

              {/* Danger Zone */}
              <div className="border-t border-state-danger/20 pt-3">
                <Button variant="danger" fullWidth onClick={handleDelete} disabled={saving}>
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                  Delete Order
                </Button>
              </div>
            </div>
          </Panel>

          {/* Order Timeline/History */}
          <Panel title="Order Timeline">
            <div className="space-y-4">
              <div className="flex items-start gap-3">
                <div aria-hidden="true" className="mt-2 h-3 w-3 rounded-full bg-accent" />
                <div>
                  <p className="font-medium text-ink">Order Created</p>
                  <p className="text-caption text-ink-muted">
                    {order.orderDate
                      ? new Date(order.orderDate).toLocaleString("en-GB")
                      : "Unknown"}
                  </p>
                </div>
              </div>

              {order.status === "SHIPPED" && (
                <div className="flex items-start gap-3">
                  <div aria-hidden="true" className="mt-2 h-3 w-3 rounded-full bg-state-info" />
                  <div>
                    <p className="font-medium text-ink">Order Shipped</p>
                    <p className="text-caption text-ink-muted">Currently in transit</p>
                  </div>
                </div>
              )}

              {order.status === "DELIVERED" && (
                <>
                  <div className="flex items-start gap-3">
                    <div aria-hidden="true" className="mt-2 h-3 w-3 rounded-full bg-state-info" />
                    <div>
                      <p className="font-medium text-ink">Order Shipped</p>
                      <p className="text-caption text-ink-muted">Package sent to customer</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <div aria-hidden="true" className="mt-2 h-3 w-3 rounded-full bg-state-success" />
                    <div>
                      <p className="font-medium text-ink">Order Delivered</p>
                      <p className="text-caption text-ink-muted">Successfully completed</p>
                    </div>
                  </div>
                </>
              )}

              {order.status === "CANCELLED" && (
                <div className="flex items-start gap-3">
                  <div aria-hidden="true" className="mt-2 h-3 w-3 rounded-full bg-state-danger" />
                  <div>
                    <p className="font-medium text-ink">Order Cancelled</p>
                    <p className="text-caption text-ink-muted">Order was cancelled</p>
                  </div>
                </div>
              )}
            </div>
          </Panel>

          {/* Order Summary Card */}
          <Panel title="Order Summary" glass>
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-label text-ink-muted">Order ID:</span>
                <span className="font-mono text-label font-medium text-ink">#{order.id}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-label text-ink-muted">Items:</span>
                <span className="font-medium text-ink">{items.length}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-label text-ink-muted">Status:</span>
                <StatusPill status={order.status} />
              </div>
              <div className="flex items-center justify-between border-t border-white/[0.06] pt-2">
                <span className="font-semibold text-ink">Total:</span>
                <span className="text-h2 font-semibold text-state-success">
                  {money(order.totalAmount)}
                </span>
              </div>
            </div>
          </Panel>

          {/* Additional Actions */}
          <Panel
            title={
              <span className="flex items-center gap-2">
                <Archive className="h-5 w-5 text-ink-subtle" aria-hidden="true" />
                Additional Actions
              </span>
            }
          >
            <div className="space-y-3">
              <Button
                variant="secondary"
                fullWidth
                onClick={() => {
                  navigator.clipboard.writeText(
                    `Order #${order.id} - Status: ${order.status} - Total: ${money(order.totalAmount)}`
                  );
                  setSuccessMessage("Order details copied to clipboard");
                }}
              >
                <FileText className="h-4 w-4" aria-hidden="true" />
                Copy Order Info
              </Button>

              <Button
                variant="secondary"
                fullWidth
                onClick={() => {
                  const printContent = `
                      ORDER RECEIPT
                      
                      Order #: ${order.id}
                      Date: ${order.orderDate ? new Date(order.orderDate).toLocaleDateString() : "N/A"}
                      Status: ${order.status}
                      
                      Customer: ${order.customerName || "N/A"}
                      Email: ${order.customerEmail || "N/A"}
                      
                      Shipping Address:
                      ${order.shippingAddress || "N/A"}
                      
                      Items:
                      ${items
                        .map((item) => {
                          const prod = item.product || {};
                          const price = parseFloat(item.priceAtPurchase || item.price || 0);
                          const quantity = parseInt(item.quantity || 1);
                          return `- ${prod.name || "Product"} x${quantity} @ ₹${price.toFixed(2)} = ₹${(price * quantity).toFixed(2)}`;
                        })
                        .join("\n")}
                      
                      Total: ₹${order.totalAmount.toFixed(2)}
                    `;

                  const printWindow = window.open("", "_blank");
                  printWindow.document.write(`
                      <html>
                        <head><title>Order ${order.id} Receipt</title></head>
                        <body style="font-family: monospace; white-space: pre-wrap; padding: 20px;">
                          ${printContent}
                        </body>
                      </html>
                    `);
                  printWindow.document.close();
                  printWindow.print();
                  setSuccessMessage("Receipt opened for printing");
                }}
              >
                <Printer className="h-4 w-4" aria-hidden="true" />
                Print Receipt
              </Button>
            </div>
          </Panel>

          {/* Status legend keeps the colour mapping explicit */}
          <Card padding="sm" className="flex flex-wrap items-center gap-2">
            <Badge tone="warning">Pending</Badge>
            <Badge tone="info">Shipped</Badge>
            <Badge tone="success">Delivered</Badge>
            <Badge tone="danger">Cancelled</Badge>
          </Card>
        </div>
      </div>

      {/* Invoice modal — server-generated invoice for this order */}
      <Modal
        open={Boolean(invoice)}
        onClose={() => setInvoice(null)}
        title="Invoice"
        size="lg"
        footer={
          <Button variant="secondary" onClick={() => setInvoice(null)}>
            Close
          </Button>
        }
      >
        {invoice && (
          <div>
            <p className="mb-4 font-mono text-label text-ink-muted">{invoice.invoiceNumber}</p>

            <div className="mb-4 space-y-1 text-label text-ink-muted">
              <p>
                <span className="text-ink-subtle">Order:</span> #{invoice.orderId}
              </p>
              <p>
                <span className="text-ink-subtle">Customer:</span> {invoice.customer}
              </p>
              <p>
                <span className="text-ink-subtle">Email:</span> {invoice.customerEmail}
              </p>
              <p>
                <span className="text-ink-subtle">Status:</span> {invoice.status}
              </p>
            </div>

            <div className="overflow-x-auto">
              <table className="mb-4 w-full border-collapse text-label">
                <thead>
                  <tr className="border-b border-white/[0.06]">
                    <th scope="col" className={thClass}>Product</th>
                    <th scope="col" className={cn(thClass, "text-center")}>Qty</th>
                    <th scope="col" className={cn(thClass, "text-right")}>Line total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.05]">
                  {(invoice.items || []).map((line, index) => (
                    <tr key={`${line.product}-${index}`}>
                      <td className="px-4 py-2 text-ink">{line.product}</td>
                      <td className="px-4 py-2 text-center text-ink-muted">{line.quantity}</td>
                      <td className="px-4 py-2 text-right text-ink">
                        {money(Number(line.lineTotal))}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="space-y-1 text-label">
              <div className="flex justify-between">
                <span className="text-ink-muted">Subtotal</span>
                <span className="text-ink">{money(Number(invoice.subtotal))}</span>
              </div>
              {Number(invoice.discount) > 0 && (
                <div className="flex justify-between text-state-success">
                  <span>
                    Discount{invoice.couponCode ? ` (${invoice.couponCode})` : ""}
                  </span>
                  <span>-{money(Number(invoice.discount))}</span>
                </div>
              )}
              <div className="flex justify-between border-t border-white/[0.06] pt-2 font-semibold text-ink">
                <span>Total ({invoice.currency})</span>
                <span>{money(Number(invoice.total))}</span>
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Back to Orders Button */}
      <div className="flex justify-center">
        <Button variant="secondary" onClick={handleBack}>
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Orders List
        </Button>
      </div>
    </div>
  );
}
