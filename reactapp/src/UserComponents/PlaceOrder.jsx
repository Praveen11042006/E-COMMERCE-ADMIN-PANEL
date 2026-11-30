import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  BadgeCheck,
  CheckCircle2,
  CreditCard,
  Download,
  PackagePlus,
  Printer,
  ShoppingBag,
  Tag,
  XCircle,
} from 'lucide-react';
import {
  fetchProductsPaged,
  getProduct,
  createOrder,
  validateCoupon,
  payOrder,
  fetchInvoice,
} from '../utils/api';
import { useCart } from '../cart/cartContext';
import { formatCurrency } from '../design/lib/format.js';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  Modal,
  Panel,
  SectionHeader,
  Select,
  Skeleton,
  StatusPill,
  Stepper,
  Textarea,
} from '../design/primitives';

const PAGE_SIZE = 12;
const SORT_MAP = {
  'name-asc': 'name,asc',
  'name-desc': 'name,desc',
  'price-asc': 'price,asc',
  'price-desc': 'price,desc',
  'stock-asc': 'stockQuantity,asc',
  'stock-desc': 'stockQuantity,desc',
};

const TOAST_TONES = {
  success: 'border-state-success/30 bg-state-success/10 text-state-success',
  error: 'border-state-danger/30 bg-state-danger/10 text-state-danger',
  warning: 'border-state-warning/30 bg-state-warning/10 text-state-warning',
  info: 'border-state-info/30 bg-state-info/10 text-state-info',
};

const PlaceOrder = () => {
  // The cart lines live in CartContext (single source of truth, persisted);
  // only the customer fields are local to this page.
  const cart = useCart();
  const cartItems = cart.items;
  const [order, setOrder] = useState({
    customerName: '',
    customerEmail: '',
    shippingAddress: '',
  });
  // One page of the catalogue at a time; `catalog` remembers every product seen so a
  // cart line added on another page still resolves its price, stock and name.
  const [pageProducts, setPageProducts] = useState([]);
  const [catalog, setCatalog] = useState({});
  const [meta, setMeta] = useState({ page: 0, totalPages: 0, totalElements: 0, first: true, last: true });
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [alert, setAlert] = useState({ show: false, message: '', type: '' });
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [sortBy, setSortBy] = useState('name-asc');
  const [couponCode, setCouponCode] = useState('');
  const [coupon, setCoupon] = useState(null);
  const [couponMessage, setCouponMessage] = useState('');
  // Phase 9 checkout completion: order → payment → invoice hand-off states.
  // `createdOrder` holds the raw backend response of POST /api/orders — the backend
  // is authoritative for the order id and total amount.
  const [createdOrder, setCreatedOrder] = useState(null);
  const [payment, setPayment] = useState(null);
  const [paying, setPaying] = useState(false);
  const [invoice, setInvoice] = useState(null);
  const [invoiceLoading, setInvoiceLoading] = useState(false);
  const [panelError, setPanelError] = useState('');
  const navigate = useNavigate();

  const loadProducts = useCallback(async () => {
    try {
      setLoading(true);
      const response = await fetchProductsPaged({
        page,
        size: PAGE_SIZE,
        sort: SORT_MAP[sortBy] || 'name,asc',
        search: searchTerm.trim() || undefined,
        category: categoryFilter.trim() || undefined,
      });
      const data = response.data || {};
      const content = Array.isArray(data.content) ? data.content : [];
      setPageProducts(content);
      setCatalog((prev) => {
        const next = { ...prev };
        content.forEach((p) => { next[p.id] = p; });
        return next;
      });
      setMeta({
        page: data.page ?? page,
        totalPages: data.totalPages ?? 0,
        totalElements: data.totalElements ?? 0,
        first: data.first ?? true,
        last: data.last ?? true,
      });
    } catch (error) {
      console.error('Error fetching products:', error);
      showMessage('❌ Failed to load products', 'error');
      setPageProducts([]);
    } finally {
      setLoading(false);
    }
  }, [page, sortBy, searchTerm, categoryFilter]);

  // Debounce text filters; page and sort changes reload straight away.
  useEffect(() => {
    const timer = setTimeout(loadProducts, 300);
    return () => clearTimeout(timer);
  }, [loadProducts]);

  // Any filter change restarts at the first page.
  useEffect(() => {
    setPage(0);
  }, [searchTerm, categoryFilter, sortBy]);

  const showMessage = (text, type) => {
    setAlert({ show: true, message: text, type });
    setTimeout(() => {
      setAlert({ show: false, message: '', type: '' });
    }, 3000);
  };

  /*
   * Revalidate the persisted cart once on mount: a product restored from
   * localStorage may have been deleted or restocked since it was saved.
   * Prices/stock always come from the API here — never from storage.
   */
  const reconciledRef = useRef(false);
  useEffect(() => {
    if (reconciledRef.current) return undefined;
    reconciledRef.current = true;

    const missing = cartItems
      .map((item) => item.productId)
      .filter((productId) => !catalog[productId]);
    if (missing.length === 0) return undefined;

    let cancelled = false;
    Promise.all(
      missing.map((productId) =>
        getProduct(productId)
          .then((res) => res?.data || null)
          .catch(() => null)
      )
    ).then((found) => {
      if (cancelled) return;

      const resolved = {};
      found.forEach((product) => {
        if (product && product.id != null) resolved[product.id] = product;
      });
      if (Object.keys(resolved).length > 0) {
        setCatalog((prev) => ({ ...prev, ...resolved }));
      }

      cartItems.forEach((item) => {
        const product = resolved[item.productId];
        if (!product) {
          // The product no longer exists in the catalogue: drop the stale line
          // instead of sending an order the backend would reject.
          cart.removeItem(item.productId);
          showMessage('⚠️ An item is no longer available and was removed', 'warning');
          return;
        }
        const stock = Number(product.stockQuantity) || 0;
        if (stock <= 0) {
          cart.removeItem(item.productId);
          showMessage(`⚠️ ${product.name} is out of stock and was removed`, 'warning');
        } else if (item.quantity > stock) {
          cart.setQuantity(item.productId, stock, stock);
          showMessage(`⚠️ ${product.name} quantity adjusted to ${stock}`, 'warning');
        }
      });
    });

    return () => {
      cancelled = true;
    };
    // Runs once per mount on purpose: later catalogue pages register their own
    // products and must not trigger a second reconciliation pass.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Messages are unchanged from the previous implementation; only the state
  // they act on moved into the shared cart context.
  const addItem = (product) => {
    if (cart.hasItem(product.id)) {
      showMessage('⚠️ Product already in order', 'warning');
      return;
    }
    if (product.stockQuantity === 0) {
      showMessage('❌ Product is out of stock', 'error');
      return;
    }
    if (cart.addItem(product, 1) === 'added') {
      showMessage(`✅ ${product.name} added to order`, 'success');
    }
  };

  const updateQuantity = (productId, qty) => {
    const product = catalog[productId];
    const result = cart.setQuantity(productId, qty, product?.stockQuantity);
    if (result.ok) return;

    if (result.reason === 'min') {
      showMessage('❌ Quantity must be at least 1', 'error');
    } else if (result.reason === 'stock') {
      showMessage(`❌ Only ${product?.stockQuantity} units available`, 'error');
    }
  };

  const removeItem = (productId) => {
    const product = catalog[productId];
    cart.removeItem(productId);
    showMessage(`🗑️ ${product?.name} removed from order`, 'info');
  };

  const getTotalAmount = () => {
    return cartItems.reduce((total, item) => {
      const product = catalog[item.productId];
      return total + (product?.price || 0) * item.quantity;
    }, 0);
  };

  const getTotalItems = () => {
    return cartItems.reduce((total, item) => total + item.quantity, 0);
  };

  const clearFilters = () => {
    setSearchTerm('');
    setCategoryFilter('');
    setSortBy('name-asc');
  };

  const applyCoupon = async () => {
    if (!couponCode.trim()) return;
    try {
      const res = await validateCoupon(couponCode.trim(), getTotalAmount());
      const data = res.data;
      if (data.valid) {
        setCoupon(data);
        setCouponMessage(`✅ ${data.message} (-${formatCurrency(data.discount)})`);
      } else {
        setCoupon(null);
        setCouponMessage(`❌ ${data.message}`);
      }
    } catch {
      setCoupon(null);
      setCouponMessage('❌ Could not validate coupon');
    }
  };

  const getDiscount = () => (coupon ? coupon.discount : 0);
  const getFinalTotal = () => Math.max(0, getTotalAmount() - getDiscount());

  const handleSubmit = async () => {
    if (cartItems.length === 0) {
      showMessage("❌ Please select at least one product", 'error');
      return;
    }

    if (!order.customerName.trim() || !order.customerEmail.trim() || !order.shippingAddress.trim()) {
      showMessage("❌ Please fill in all required fields", 'error');
      return;
    }

    try {
      setSubmitting(true);

      const orderData = {
        customerName: order.customerName.trim(),
        customerEmail: order.customerEmail.trim(),
        shippingAddress: order.shippingAddress.trim(),
        orderItems: cartItems.map(({ productId, quantity }) => ({ productId, quantity })),
        totalAmount: getTotalAmount(),
        couponCode: coupon ? coupon.code : undefined,
        status: 'PENDING'
      };

      const res = await createOrder(orderData);
      // NOTE: Backend already deducts stock atomically — do NOT call updateProduct here.
      // Phase 9: keep the created order (backend is authoritative for id + total)
      // and hand off to the payment step instead of silently resetting the form.
      setPanelError('');
      setPayment(null);
      setInvoice(null);
      setCreatedOrder(res.data);
      // The order is stored server-side now, so the cart has done its job.
      // A failed request never reaches this line, so the cart is preserved.
      cart.clearCart();
    } catch (error) {
      console.error('Error placing order:', error);
      const errorMessage = error.response?.data?.message || 'Order placement failed. Please try again.';
      showMessage(`❌ ${errorMessage}`, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  /* ------------------- Phase 9: payment → invoice handlers ------------------- */

  const handlePayNow = async () => {
    if (!createdOrder || paying) return;
    try {
      setPaying(true);
      setPanelError('');
      // The client only sends the orderId — the backend derives the amount from
      // the stored order, so the browser can never decide the payment amount.
      const res = await payOrder(createdOrder.id, 'MOCK');
      setPayment(res.data);
    } catch (error) {
      console.error('Payment failed:', error);
      setPanelError(error.response?.data?.message || 'Payment failed. Please try again.');
    } finally {
      setPaying(false);
    }
  };

  const handleViewInvoice = async () => {
    if (!createdOrder || invoiceLoading) return;
    try {
      setInvoiceLoading(true);
      setPanelError('');
      const res = await fetchInvoice(createdOrder.id);
      setInvoice(res.data);
    } catch (error) {
      console.error('Invoice fetch failed:', error);
      setPanelError(error.response?.data?.message || 'Could not load the invoice.');
    } finally {
      setInvoiceLoading(false);
    }
  };

  const resetCheckout = () => {
    setCreatedOrder(null);
    setPayment(null);
    setInvoice(null);
    setPanelError('');
    setCouponCode('');
    setCoupon(null);
    setCouponMessage('');
    cart.clearCart();
    setOrder({
      customerName: '',
      customerEmail: '',
      shippingAddress: '',
    });
    loadProducts();
  };

  const escapeHtml = (value) =>
    String(value ?? '').replace(/[&<>"']/g, (c) => (
      { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
    ));

  // Browser print via a lightweight popup — no PDF library required.
  // Invoice content is the exact backend response, HTML-escaped.
  const handlePrintInvoice = () => {
    if (!invoice) return;
    const printWindow = window.open('', '_blank', 'width=820,height=960');
    if (!printWindow) {
      setPanelError('Please allow pop-ups to print the invoice.');
      return;
    }
    const rows = (invoice.items || []).map((it) => `
      <tr>
        <td>${escapeHtml(it.product)}</td>
        <td style="text-align:right">${escapeHtml(it.quantity)}</td>
        <td style="text-align:right">${escapeHtml(it.unitPrice)}</td>
        <td style="text-align:right">${escapeHtml(it.lineTotal)}</td>
      </tr>`).join('');
    const discountRow = invoice.discount
      ? `<div>Discount${invoice.couponCode ? ` (${escapeHtml(invoice.couponCode)})` : ''}: -${escapeHtml(invoice.discount)}</div>`
      : '';
    printWindow.document.write(`<!doctype html>
<html>
<head>
<title>Invoice ${escapeHtml(invoice.invoiceNumber)}</title>
<style>
  body { font-family: Arial, Helvetica, sans-serif; margin: 40px; color: #111; }
  h1 { font-size: 22px; margin: 0 0 4px; }
  .muted { color: #555; font-size: 12px; margin: 2px 0; }
  .section { margin-top: 14px; font-size: 13px; line-height: 1.6; }
  table { width: 100%; border-collapse: collapse; margin-top: 16px; }
  th, td { border-bottom: 1px solid #ddd; padding: 7px 8px; font-size: 13px; text-align: left; }
  th:last-child, td:last-child { text-align: right; }
  .totals { margin-top: 16px; text-align: right; font-size: 14px; line-height: 1.8; }
  .grand { font-size: 17px; font-weight: bold; }
</style>
</head>
<body>
  <h1>Invoice ${escapeHtml(invoice.invoiceNumber)}</h1>
  <p class="muted">Order #${escapeHtml(invoice.orderId)} &bull; ${escapeHtml(invoice.orderDate)} &bull; Currency: ${escapeHtml(invoice.currency)}</p>
  <div class="section">
    <strong>Customer:</strong> ${escapeHtml(invoice.customer)} (${escapeHtml(invoice.customerEmail)})<br>
    <strong>Shipping address:</strong> ${escapeHtml(invoice.shippingAddress)}<br>
    <strong>Order status:</strong> ${escapeHtml(invoice.status)}
  </div>
  <table>
    <thead>
      <tr><th>Item</th><th style="text-align:right">Qty</th><th style="text-align:right">Unit price</th><th style="text-align:right">Line total</th></tr>
    </thead>
    <tbody>${rows}</tbody>
  </table>
  <div class="totals">
    <div>Subtotal: ${escapeHtml(invoice.subtotal)}</div>
    ${discountRow}
    <div class="grand">Total: ${escapeHtml(invoice.total)} ${escapeHtml(invoice.currency)}</div>
  </div>
</body>
</html>`);
    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => printWindow.print(), 350);
  };

  /**
   * Downloads the exact invoice payload already fetched through the authorized
   * endpoint. No new request, no URL exposure, no PDF library.
   */
  const handleDownloadInvoice = () => {
    if (!invoice) return;
    if (typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') {
      setPanelError('This browser cannot download files. Please use Print Invoice.');
      return;
    }

    let objectUrl = null;
    try {
      const payload = JSON.stringify(invoice, null, 2);
      const blob = new Blob([payload], { type: 'application/json' });
      objectUrl = URL.createObjectURL(blob);

      const rawName = invoice.invoiceNumber
        ? `invoice-${invoice.invoiceNumber}`
        : `invoice-order-${invoice.orderId ?? 'unknown'}`;
      const safeName = String(rawName).replace(/[^A-Za-z0-9._-]+/g, '_');

      const link = document.createElement('a');
      link.href = objectUrl;
      link.download = `${safeName}.json`;
      link.rel = 'noopener';
      document.body.appendChild(link);
      link.click();
      link.remove();
      setPanelError('');
    } catch (error) {
      console.error('Invoice download failed:', error);
      setPanelError('Could not download the invoice. Please try again.');
    } finally {
      // Release the temporary object URL once the browser has started the download.
      if (objectUrl) {
        setTimeout(() => URL.revokeObjectURL(objectUrl), 0);
      }
    }
  };

  if (loading && pageProducts.length === 0) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-9 w-72" />
        <Skeleton className="h-24 w-full rounded-panel" />
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          {[...Array(3)].map((_, i) => (
            <Skeleton key={i} className="h-48 w-full rounded-card" />
          ))}
        </div>
        <p className="sr-only" role="status">
          Loading products
        </p>
      </div>
    );
  }

  const currentStep = invoice || payment || createdOrder ? 3 : cartItems.length > 0 ? 2 : 1;

  return (
    <div className="space-y-6">
      {/* non-blocking toast — replaces the old full-screen alert overlay */}
      {alert.show && (
        <div className="fixed right-4 top-4 z-toast w-[min(24rem,calc(100vw-2rem))]">
          <div
            role={alert.type === 'error' ? 'alert' : 'status'}
            className={`flex items-start justify-between gap-3 rounded-card border px-4 py-3 text-label shadow-lift backdrop-blur-glass ${
              TOAST_TONES[alert.type] || TOAST_TONES.info
            }`}
          >
            <span className="flex-1">{alert.message}</span>
            <button
              type="button"
              aria-label="Dismiss notification"
              onClick={() => setAlert({ show: false, message: '', type: '' })}
              className="rounded-field text-current opacity-70 transition-opacity hover:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-soft"
            >
              <XCircle className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      <SectionHeader
        level={2}
        eyebrow="Checkout"
        title="Place New Order"
        description="Add products and customer details to place an order"
        actions={
          <>
            <Badge tone="accent" size="md">
              <ShoppingBag className="h-3.5 w-3.5" aria-hidden="true" />
              {getTotalItems()} items
            </Badge>
            <Badge tone="success" size="md">
              {formatCurrency(getTotalAmount())}
            </Badge>
          </>
        }
      />

      <Stepper
        steps={['Customer details', 'Select products', 'Review & pay']}
        current={currentStep}
        className="rounded-panel border border-white/[0.06] bg-surface-1/60 px-4 py-3"
      />

      {/* ---------------- 1. customer information ---------------- */}
      <Panel eyebrow="Step 1" title="Customer Information" headingLevel={2}>
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <Input
            label="Customer Name"
            type="text"
            value={order.customerName}
            onChange={e => setOrder({ ...order, customerName: e.target.value })}
            placeholder="Enter customer name"
            required
          />
          <Input
            label="Customer Email"
            type="email"
            value={order.customerEmail}
            onChange={e => setOrder({ ...order, customerEmail: e.target.value })}
            placeholder="customer@example.com"
            required
          />
          <Textarea
            label="Shipping Address"
            value={order.shippingAddress}
            onChange={e => setOrder({ ...order, shippingAddress: e.target.value })}
            rows={3}
            placeholder="Enter complete shipping address"
            required
            containerClassName="sm:col-span-2"
          />
        </div>
      </Panel>

      {/* ---------------- 2. select products ---------------- */}
      <Panel
        eyebrow="Step 2"
        title="Select Products"
        headingLevel={2}
        description="Search and filter the live catalogue; items stay in your order while you page."
      >
        <div className="mb-5 rounded-field border border-white/[0.06] bg-surface-inset/60 p-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Input
              label="Search"
              type="text"
              placeholder="Search products..."
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              containerClassName="lg:col-span-1"
            />
            <Input
              label="Category"
              type="text"
              placeholder="Filter by category..."
              value={categoryFilter}
              onChange={e => setCategoryFilter(e.target.value)}
            />
            <Select
              label="Sort by"
              value={sortBy}
              onChange={e => setSortBy(e.target.value)}
            >
              <option value="name-asc">Name (A-Z)</option>
              <option value="name-desc">Name (Z-A)</option>
              <option value="price-asc">Price (Low-High)</option>
              <option value="price-desc">Price (High-Low)</option>
              <option value="stock-asc">Stock (Low-High)</option>
              <option value="stock-desc">Stock (High-Low)</option>
            </Select>
            <div className="flex items-end">
              <Button variant="secondary" onClick={clearFilters} fullWidth>
                Clear Filters
              </Button>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 xl:grid-cols-3">
          {pageProducts.length > 0 ? (
            pageProducts.map(product => {
              const inOrder = cartItems.some(item => item.productId === product.id);
              return (
                <Card key={product.id} padding="md" className="flex flex-col">
                  <h3 className="text-h3 font-semibold text-ink">{product.name}</h3>
                  <p className="mt-1.5 line-clamp-2 text-label text-ink-muted">
                    {product.description || "No description available"}
                  </p>

                  <div className="mt-3 flex flex-wrap gap-2">
                    <Badge tone="success">{formatCurrency(product.price)}</Badge>
                    {product.category && <Badge tone="info">{product.category}</Badge>}
                    <Badge tone={product.stockQuantity === 0 ? 'danger' : 'neutral'}>
                      {product.stockQuantity === 0 ? 'Out of Stock' : `${product.stockQuantity} in stock`}
                    </Badge>
                  </div>

                  <div className="mt-auto flex justify-end pt-4">
                    {product.stockQuantity > 0 ? (
                      <Button
                        size="sm"
                        onClick={() => addItem(product)}
                        disabled={inOrder}
                        aria-label={
                          inOrder
                            ? `Added: ${product.name}`
                            : `Add to Order: ${product.name}`
                        }
                      >
                        <PackagePlus className="h-4 w-4" aria-hidden="true" />
                        {inOrder ? 'Added ✓' : 'Add to Order'}
                      </Button>
                    ) : (
                      <Button size="sm" variant="secondary" disabled>
                        Out of Stock
                      </Button>
                    )}
                  </div>
                </Card>
              );
            })
          ) : (
            <div className="col-span-full">
              <EmptyState
                title="No products found"
                description={
                  meta.totalElements === 0 && !searchTerm && !categoryFilter
                    ? 'No products available in the database'
                    : 'Try adjusting your search or filters'
                }
                action={
                  meta.totalElements === 0 && !searchTerm && !categoryFilter ? (
                    <Button variant="secondary" onClick={loadProducts}>
                      Retry Loading
                    </Button>
                  ) : null
                }
              />
            </div>
          )}
        </div>

        {/* Server-side pagination */}
        <div className="mt-5 flex flex-col items-center justify-between gap-4 border-t border-white/[0.06] pt-4 sm:flex-row">
          <p className="text-label text-ink-muted">
            Page {Math.min(meta.page + 1, Math.max(meta.totalPages, 1))} of {Math.max(meta.totalPages, 1)}
          </p>
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setPage((p) => Math.max(0, p - 1))}
              disabled={meta.first || loading}
            >
              Previous
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setPage((p) => p + 1)}
              disabled={meta.last || loading}
            >
              Next
            </Button>
          </div>
        </div>
      </Panel>

      {/* ---------------- 3. order summary ---------------- */}
      <Panel
        eyebrow="Step 3"
        title={`Order Summary (${cartItems.length} items)`}
        headingLevel={2}
      >
        {cartItems.length === 0 ? (
          <EmptyState
            title="No items selected yet"
            description="Add products from above to place your order"
            compact
          />
        ) : (
          <div className="space-y-4">
            {cartItems.map(item => {
              const product = catalog[item.productId];
              if (!product) return null;

              return (
                <div
                  key={item.productId}
                  className="rounded-field border border-white/[0.06] bg-surface-inset/60 p-4"
                >
                  <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-ink">{product.name}</p>
                      <p className="mt-0.5 line-clamp-1 text-label text-ink-muted">
                        {product.description}
                      </p>
                      <p className="mt-1 text-label font-medium text-state-success">
                        {formatCurrency(product.price)} each
                      </p>
                    </div>

                    <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
                      <div className="flex items-end gap-2">
                        <Input
                          label="Qty"
                          aria-label={`Qty for ${product.name}`}
                          type="number"
                          min="1"
                          max={product.stockQuantity}
                          value={item.quantity}
                          onChange={e => updateQuantity(item.productId, e.target.value)}
                          containerClassName="w-24"
                          className="text-center"
                        />
                        <span className="pb-2.5 text-caption text-ink-subtle">
                          max: {product.stockQuantity}
                        </span>
                      </div>

                      <div className="font-semibold text-ink sm:ml-0">
                        {formatCurrency(product.price * item.quantity)}
                      </div>

                      <Button
                        variant="danger"
                        size="sm"
                        onClick={() => removeItem(item.productId)}
                        aria-label={`Remove ${product.name}`}
                      >
                        Remove
                      </Button>
                    </div>
                  </div>
                </div>
              );
            })}

            <div className="space-y-4 border-t border-white/[0.06] pt-5">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                <Input
                  label="Coupon code"
                  type="text"
                  value={couponCode}
                  onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                  placeholder="Coupon code (optional)"
                  className="uppercase"
                  containerClassName="flex-1"
                />
                <Button variant="secondary" onClick={applyCoupon} className="sm:mb-0">
                  <Tag className="h-4 w-4" aria-hidden="true" />
                  Apply
                </Button>
              </div>

              {couponMessage && (
                <p className={`text-label ${coupon ? 'text-state-success' : 'text-state-danger'}`}>
                  {couponMessage}
                </p>
              )}

              <div className="flex items-center justify-between">
                <span className="text-label font-medium text-ink-muted">Subtotal:</span>
                <span className="text-label text-ink-muted">{formatCurrency(getTotalAmount())}</span>
              </div>

              {coupon && (
                <div className="flex items-center justify-between">
                  <span className="text-label font-medium text-ink-muted">
                    Discount ({coupon.code}):
                  </span>
                  <span className="text-label font-medium text-state-success">
                    -{formatCurrency(getDiscount())}
                  </span>
                </div>
              )}

              <div className="flex items-center justify-between border-t border-white/[0.06] pt-3">
                <span className="text-h3 font-semibold text-ink">Total:</span>
                <span className="text-h2 font-semibold text-state-success">
                  {formatCurrency(getFinalTotal())}
                </span>
              </div>
            </div>
          </div>
        )}
      </Panel>

      <div className="flex justify-center">
        <Button
          size="lg"
          variant="success"
          onClick={handleSubmit}
          disabled={cartItems.length === 0 || submitting}
          loading={submitting}
          className="min-w-[220px]"
        >
          {submitting ? 'Processing...' : `Place Order • ${formatCurrency(getFinalTotal())}`}
        </Button>
      </div>

      {/* ---------------- payment step: order created ---------------- */}
      <Modal
        open={Boolean(createdOrder && !payment && !invoice)}
        onClose={() => {}}
        closeOnBackdrop={false}
        closeOnEscape={false}
        showClose={false}
        title="Order placed successfully"
        description="Complete the payment to finish checkout."
        footer={
          <div className="flex w-full flex-col gap-2">
            <Button variant="success" fullWidth onClick={handlePayNow} loading={paying}>
              {paying ? 'Processing payment...' : `Pay Now • ${formatCurrency(createdOrder?.totalAmount)}`}
            </Button>
            <div className="flex gap-2">
              <Button
                variant="secondary"
                size="sm"
                fullWidth
                onClick={() => navigate('/user/orders')}
              >
                View My Orders
              </Button>
              <Button variant="secondary" size="sm" fullWidth onClick={resetCheckout}>
                Start New Order
              </Button>
            </div>
          </div>
        }
      >
        <div className="space-y-3">
          <div className="flex items-center gap-2 text-label text-ink">
            <BadgeCheck className="h-5 w-5 text-state-success" aria-hidden="true" />
            Your order is stored — only the mock payment is left.
          </div>

          <dl className="space-y-2 rounded-field border border-white/[0.06] bg-surface-inset/70 p-4 text-label">
            <div className="flex justify-between gap-4">
              <dt className="text-ink-muted">Order ID</dt>
              <dd className="font-semibold text-ink">#{createdOrder?.id}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-ink-muted">Status</dt>
              <dd><StatusPill status={createdOrder?.status} surface="dark" /></dd>
            </div>
            {createdOrder?.discountAmount > 0 && (
              <div className="flex justify-between gap-4">
                <dt className="text-ink-muted">
                  Discount {createdOrder.couponCode ? `(${createdOrder.couponCode})` : ''}
                </dt>
                <dd className="text-state-success">-{formatCurrency(createdOrder.discountAmount)}</dd>
              </div>
            )}
            <div className="flex justify-between gap-4 border-t border-white/[0.06] pt-2">
              <dt className="text-ink-muted">Amount due (server-confirmed)</dt>
              <dd className="text-body font-semibold text-ink">
                {formatCurrency(createdOrder?.totalAmount)}
              </dd>
            </div>
          </dl>

          {panelError && <p className="text-label text-state-danger" role="alert">{panelError}</p>}
          <p className="text-center text-caption text-ink-subtle">
            Mock payment gateway — the amount is confirmed by the server.
          </p>
        </div>
      </Modal>

      {/* ---------------- payment step: paid ---------------- */}
      <Modal
        open={Boolean(createdOrder && payment && !invoice)}
        onClose={() => {}}
        closeOnBackdrop={false}
        closeOnEscape={false}
        showClose={false}
        title="Payment successful"
        description={`Order #${createdOrder?.id} has been paid.`}
        footer={
          <div className="flex w-full flex-col gap-2">
            <Button fullWidth onClick={handleViewInvoice} loading={invoiceLoading}>
              {invoiceLoading ? 'Loading invoice...' : 'View Invoice'}
            </Button>
            <div className="flex gap-2">
              <Button
                variant="secondary"
                size="sm"
                fullWidth
                onClick={() => navigate('/user/orders')}
              >
                View My Orders
              </Button>
              <Button variant="secondary" size="sm" fullWidth onClick={resetCheckout}>
                Start New Order
              </Button>
            </div>
          </div>
        }
      >
        <div className="space-y-3">
          <div className="flex items-center gap-2 text-label text-ink">
            <CheckCircle2 className="h-5 w-5 text-state-success" aria-hidden="true" />
            Payment recorded against this order.
          </div>

          <dl className="space-y-2 rounded-field border border-white/[0.06] bg-surface-inset/70 p-4 text-label">
            <div className="flex justify-between gap-4">
              <dt className="text-ink-muted">Amount paid</dt>
              <dd className="font-semibold text-ink">{formatCurrency(payment?.amount)}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-ink-muted">Payment status</dt>
              <dd><StatusPill kind="payment" status={payment?.status} surface="dark" /></dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-ink-muted">Transaction ref</dt>
              <dd className="break-all font-mono text-caption text-ink">{payment?.transactionRef}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-ink-muted">Invoice no.</dt>
              <dd className="font-mono text-caption text-ink">{payment?.invoiceNumber}</dd>
            </div>
          </dl>

          {panelError && <p className="text-label text-state-danger" role="alert">{panelError}</p>}
        </div>
      </Modal>

      {/* ---------------- invoice (exact backend response) ---------------- */}
      <Modal
        open={Boolean(invoice)}
        onClose={() => setInvoice(null)}
        title={`Invoice ${invoice?.invoiceNumber || ''}`}
        description={
          invoice
            ? `Order #${invoice.orderId} • ${invoice.orderDate} • Currency: ${invoice.currency}`
            : undefined
        }
        size="lg"
        footer={
          <>
            <Button variant="secondary" onClick={() => setInvoice(null)}>
              Close
            </Button>
            <Button variant="secondary" onClick={handleDownloadInvoice}>
              <Download className="h-4 w-4" aria-hidden="true" />
              Download JSON
            </Button>
            <Button onClick={handlePrintInvoice}>
              <Printer className="h-4 w-4" aria-hidden="true" />
              Print Invoice
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-x-6 gap-y-2 rounded-field border border-white/[0.06] bg-surface-inset/60 p-4 text-label sm:grid-cols-2">
            <p><span className="text-ink-subtle">Customer:</span> <span className="text-ink">{invoice?.customer}</span></p>
            <p><span className="text-ink-subtle">Email:</span> <span className="text-ink">{invoice?.customerEmail}</span></p>
            <p className="sm:col-span-2">
              <span className="text-ink-subtle">Shipping:</span> <span className="text-ink">{invoice?.shippingAddress}</span>
            </p>
            <p><span className="text-ink-subtle">Order status:</span> <span className="text-ink">{invoice?.status}</span></p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-label">
              <thead>
                <tr className="border-b border-white/[0.06] text-caption uppercase tracking-wide text-ink-subtle">
                  <th scope="col" className="py-2 pr-3 font-medium">Item</th>
                  <th scope="col" className="py-2 pr-3 text-right font-medium">Qty</th>
                  <th scope="col" className="py-2 pr-3 text-right font-medium">Unit price</th>
                  <th scope="col" className="py-2 text-right font-medium">Line total</th>
                </tr>
              </thead>
              <tbody className="text-ink">
                {(invoice?.items || []).map((it, idx) => (
                  <tr key={idx} className="border-b border-white/[0.06]">
                    <td className="py-2 pr-3">{it.product}</td>
                    <td className="py-2 pr-3 text-right">{it.quantity}</td>
                    <td className="py-2 pr-3 text-right">{formatCurrency(it.unitPrice)}</td>
                    <td className="py-2 text-right">{formatCurrency(it.lineTotal)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="space-y-2 border-t border-white/[0.06] pt-3 text-label">
            <div className="flex justify-between">
              <span className="text-ink-muted">Subtotal</span>
              <span className="text-ink">{formatCurrency(invoice?.subtotal)}</span>
            </div>
            {invoice?.discount > 0 && (
              <div className="flex justify-between">
                <span className="text-ink-muted">
                  Discount {invoice.couponCode ? `(${invoice.couponCode})` : ''}
                </span>
                <span className="text-state-success">-{formatCurrency(invoice.discount)}</span>
              </div>
            )}
            <div className="flex justify-between border-t border-white/[0.06] pt-2">
              <span className="font-semibold text-ink">Total</span>
              <span className="font-semibold text-ink">
                {formatCurrency(invoice?.total)} {invoice?.currency}
              </span>
            </div>
          </div>

          {payment && (
            <div className="space-y-2 rounded-field border border-white/[0.06] bg-surface-inset/60 p-4 text-label">
              <p className="flex items-center gap-1.5 font-semibold text-ink">
                <CreditCard className="h-4 w-4" aria-hidden="true" />
                Payment information
              </p>
              <div className="flex justify-between">
                <span className="text-ink-muted">Method</span>
                <span className="text-ink">{payment.method}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-ink-muted">Status</span>
                <span className="text-ink">{payment.status}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-ink-muted">Transaction ref</span>
                <span className="break-all font-mono text-caption text-ink">{payment.transactionRef}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-ink-muted">Paid at</span>
                <span className="text-ink">{payment.createdAt}</span>
              </div>
            </div>
          )}

          {panelError && <p className="text-label text-state-danger" role="alert">{panelError}</p>}
        </div>
      </Modal>
    </div>
  );
};

export default PlaceOrder;
