import React, { useState } from "react";
import { ChevronDown, ChevronUp, ReceiptText, XCircle } from "lucide-react";
import { cancelMyOrder } from "../utils/api.js";
import { formatCurrency, formatDate } from "../design/lib/format.js";
import { Badge, Button, Card, StatusPill } from "../design/primitives";

/**
 * Renders ONE customer order from the actual /api/orders/my contract:
 * { id, orderDate, status, totalAmount, couponCode, discountAmount,
 *   orderItems: [{ id, quantity, priceAtPurchase, product: { name, ... } }] }
 * The old version read order.productName / order.quantity, which do not exist.
 */
const UserOrderItem = ({ order, onCancel }) => {
  const [expanded, setExpanded] = useState(false);

  const items = Array.isArray(order.orderItems) ? order.orderItems : [];
  const status = (order.status || "").toUpperCase();
  // Phase 13D: payment comes from the stored Payment row projected by the backend;
  // null means the order has no payment record yet.
  const payment = order.payment || null;
  const paymentStatus = payment && payment.status ? String(payment.status).toUpperCase() : "";
  // Backend only permits cancelling PENDING/PROCESSING orders.
  const canCancel = status === "PENDING" || status === "PROCESSING";
  const totalQuantity = items.reduce((sum, item) => sum + (item.quantity || 0), 0);
  const productNames = items.map((item) => item.product?.name).filter(Boolean).join(", ");

  const handleCancel = () => {
    if (!window.confirm(`Cancel order #${order.id}?`)) return;
    // Use the customer-scoped cancel endpoint (NOT the admin status endpoint).
    // On success, parent only refreshes local state — no second API call.
    cancelMyOrder(order.id)
      .then(() => onCancel(order.id))
      .catch((err) => {
        const msg = err.response?.data?.message || "Failed to cancel order.";
        alert(msg);
      });
  };

  return (
    <Card as="li" padding="md" className="list-none">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-body font-semibold text-ink">Order #{order.id}</span>
            <StatusPill status={status || "UNKNOWN"} surface="dark" />
            {payment ? (
              <StatusPill
                kind="payment"
                status={paymentStatus}
                surface="dark"
                label={`Payment: ${paymentStatus || "UNKNOWN"}`}
              />
            ) : (
              <Badge tone="neutral">No payment recorded</Badge>
            )}
          </div>

          <p className="mt-2 text-label text-ink-subtle">Placed: {formatDate(order.orderDate)}</p>
          <p className="mt-1 truncate text-label text-ink-muted">
            {productNames || "No item details"}
            {totalQuantity > 0 && ` — ${totalQuantity} item${totalQuantity > 1 ? "s" : ""}`}
          </p>

          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-label">
            <span className="font-medium text-ink">
              Total: {formatCurrency(order.totalAmount)}
            </span>
            {order.discountAmount > 0 && (
              <span className="text-state-success">
                Discount{order.couponCode ? ` (${order.couponCode})` : ""}: -
                {formatCurrency(order.discountAmount)}
              </span>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-start gap-2 sm:flex-col sm:items-end">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setExpanded((v) => !v)}
            aria-expanded={expanded}
          >
            {expanded ? (
              <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            {expanded ? "Hide details" : "View details"}
          </Button>
          {canCancel && (
            <Button variant="danger" size="sm" onClick={handleCancel}>
              <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
              Cancel
            </Button>
          )}
        </div>
      </div>

      {expanded && (
        <div className="mt-4 border-t border-white/[0.06] pt-4">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-label">
              <thead>
                <tr className="text-caption uppercase tracking-wide text-ink-subtle">
                  <th scope="col" className="py-2 pr-3 font-medium">Product</th>
                  <th scope="col" className="py-2 pr-3 text-right font-medium">Qty</th>
                  <th scope="col" className="py-2 pr-3 text-right font-medium">Unit price</th>
                  <th scope="col" className="py-2 text-right font-medium">Subtotal</th>
                </tr>
              </thead>
              <tbody className="text-ink">
                {items.map((item) => (
                  <tr key={item.id} className="border-t border-white/[0.06]">
                    <td className="py-2 pr-3">{item.product?.name || "Product"}</td>
                    <td className="py-2 pr-3 text-right">{item.quantity}</td>
                    <td className="py-2 pr-3 text-right">
                      {formatCurrency(item.priceAtPurchase)}
                    </td>
                    <td className="py-2 text-right">
                      {formatCurrency((item.priceAtPurchase || 0) * (item.quantity || 0))}
                    </td>
                  </tr>
                ))}
                {items.length === 0 && (
                  <tr>
                    <td colSpan={4} className="py-2 text-ink-muted">
                      No item details available for this order.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-end gap-4 text-label">
            {order.discountAmount > 0 && (
              <span className="text-state-success">
                Discount{order.couponCode ? ` (${order.couponCode})` : ""}: -
                {formatCurrency(order.discountAmount)}
              </span>
            )}
            <span className="font-semibold text-ink">
              Order total: {formatCurrency(order.totalAmount)}
            </span>
          </div>

          {/* Payment: only stored fields are displayed. */}
          <div className="mt-4 rounded-field border border-white/[0.06] bg-surface-inset/70 p-4">
            <h4 className="mb-2 flex items-center gap-1.5 text-caption font-semibold uppercase tracking-wide text-ink-subtle">
              <ReceiptText className="h-3.5 w-3.5" aria-hidden="true" />
              Payment
            </h4>
            {payment ? (
              <dl className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-4">
                <div>
                  <dt className="text-caption text-ink-subtle">Status</dt>
                  <dd className="text-label text-ink">{paymentStatus || "UNKNOWN"}</dd>
                </div>
                <div>
                  <dt className="text-caption text-ink-subtle">Method</dt>
                  <dd className="text-label text-ink">{payment.method || "—"}</dd>
                </div>
                <div>
                  <dt className="text-caption text-ink-subtle">Amount</dt>
                  <dd className="text-label text-ink">{formatCurrency(payment.amount)}</dd>
                </div>
                <div>
                  <dt className="text-caption text-ink-subtle">Recorded</dt>
                  <dd className="text-label text-ink">{formatDate(payment.createdAt)}</dd>
                </div>
                {payment.transactionRef && (
                  <div className="col-span-2">
                    <dt className="text-caption text-ink-subtle">Transaction ref</dt>
                    <dd className="break-all font-mono text-caption text-ink">
                      {payment.transactionRef}
                    </dd>
                  </div>
                )}
                {payment.invoiceNumber && (
                  <div className="col-span-2">
                    <dt className="text-caption text-ink-subtle">Invoice</dt>
                    <dd className="font-mono text-caption text-ink">{payment.invoiceNumber}</dd>
                  </div>
                )}
              </dl>
            ) : (
              <p className="text-label text-ink-muted">
                No payment has been recorded for this order yet.
              </p>
            )}
          </div>
        </div>
      )}
    </Card>
  );
};

export default UserOrderItem;
