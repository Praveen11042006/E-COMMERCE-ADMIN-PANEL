import React, { useCallback, useEffect, useState } from "react";
import {
  Search,
  X,
  Trash2,
  Package,
  CheckCircle,
  AlertCircle,
  ShoppingCart,
} from "lucide-react";
import { fetchProductsPaged, createOrder } from "../utils/api";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  IconButton,
  Input,
  Panel,
  SectionHeader,
  Spinner,
  StatusPill,
  Textarea,
} from "../design/primitives";
import { formatCurrency } from "../design/lib/format";
import { cn } from "../design/lib/cn";

const PAGE_SIZE = 12;
const SORT_MAP = {
  "name-asc": "name,asc",
  "name-desc": "name,desc",
  "price-asc": "price,asc",
  "price-desc": "price,desc",
  "stock-asc": "stockQuantity,asc",
  "stock-desc": "stockQuantity,desc",
};

const fieldBase =
  "w-full rounded-field border border-white/10 bg-surface-inset/80 px-3 py-2.5 " +
  "text-body text-ink transition-colors focus:border-accent-soft focus:outline-none " +
  "focus:ring-2 focus:ring-accent-soft/30";

/** Numbered step marker used by the three panels. */
function StepMarker({ step }) {
  return (
    <span
      aria-hidden="true"
      className="grid h-8 w-8 shrink-0 place-items-center rounded-pill bg-accent/15 text-label font-bold text-accent-soft"
    >
      {step}
    </span>
  );
}

const CreateOrder = () => {
  const [order, setOrder] = useState({
    customerName: "",
    customerEmail: "",
    shippingAddress: "",
    orderItems: [],
  });

  // One page at a time; `catalog` remembers every product seen so cart lines added on
  // a previous page still resolve their name, price and stock.
  const [pageProducts, setPageProducts] = useState([]);
  const [catalog, setCatalog] = useState({});
  const [meta, setMeta] = useState({
    page: 0,
    totalPages: 0,
    totalElements: 0,
    first: true,
    last: true,
  });
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [alert, setAlert] = useState({ show: false, message: "", type: "" });
  const [searchTerm, setSearchTerm] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [sortBy, setSortBy] = useState("name-asc");

  const loadProducts = useCallback(async () => {
    try {
      setLoading(true);
      const response = await fetchProductsPaged({
        page,
        size: PAGE_SIZE,
        sort: SORT_MAP[sortBy] || "name,asc",
        search: searchTerm.trim() || undefined,
        category: categoryFilter.trim() || undefined,
      });
      const data = response.data || {};
      const content = Array.isArray(data.content) ? data.content : [];
      setPageProducts(content);
      setCatalog((prev) => {
        const next = { ...prev };
        content.forEach((p) => {
          next[p.id] = p;
        });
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
      console.error("Error fetching products:", error);
      showMessage("❌ Failed to load products", "error");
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
      setAlert({ show: false, message: "", type: "" });
    }, 3000);
  };

  const addItem = (product) => {
    if (!order.orderItems.find((item) => item.productId === product.id)) {
      if (product.stockQuantity === 0) {
        showMessage("❌ Product is out of stock", "error");
        return;
      }
      setOrder({
        ...order,
        orderItems: [...order.orderItems, { productId: product.id, quantity: 1 }],
      });
      showMessage(`✅ ${product.name} added to order`, "success");
    } else {
      showMessage("⚠️ Product already in order", "warning");
    }
  };

  const updateQuantity = (productId, qty) => {
    const quantity = parseInt(qty);
    const product = catalog[productId];

    if (quantity < 1) {
      showMessage("❌ Quantity must be at least 1", "error");
      return;
    }

    if (quantity > product.stockQuantity) {
      showMessage(`❌ Only ${product.stockQuantity} units available`, "error");
      return;
    }

    setOrder({
      ...order,
      orderItems: order.orderItems.map((item) =>
        item.productId === productId ? { ...item, quantity } : item
      ),
    });
  };

  const removeItem = (productId) => {
    const product = catalog[productId];
    setOrder({
      ...order,
      orderItems: order.orderItems.filter((item) => item.productId !== productId),
    });
    showMessage(`🗑️ ${product?.name} removed from order`, "info");
  };

  const getTotalAmount = () => {
    return order.orderItems.reduce((total, item) => {
      const product = catalog[item.productId];
      return total + (product?.price || 0) * item.quantity;
    }, 0);
  };

  const getTotalItems = () => {
    return order.orderItems.reduce((total, item) => total + item.quantity, 0);
  };

  const clearFilters = () => {
    setSearchTerm("");
    setCategoryFilter("");
    setSortBy("name-asc");
  };

  const handleSubmit = async () => {
    if (order.orderItems.length === 0) {
      showMessage("❌ Please select at least one product", "error");
      return;
    }

    if (
      !order.customerName.trim() ||
      !order.customerEmail.trim() ||
      !order.shippingAddress.trim()
    ) {
      showMessage("❌ Please fill in all required fields", "error");
      return;
    }

    try {
      setSubmitting(true);

      // Prepare order data for API
      const orderData = {
        customerName: order.customerName.trim(),
        customerEmail: order.customerEmail.trim(),
        shippingAddress: order.shippingAddress.trim(),
        orderItems: order.orderItems,
        totalAmount: getTotalAmount(),
        status: "PENDING",
      };

      // Create the order
      await createOrder(orderData);

      showMessage("✅ Order created successfully!", "success");

      // Reset form after successful submission
      setTimeout(() => {
        setOrder({
          customerName: "",
          customerEmail: "",
          shippingAddress: "",
          orderItems: [],
        });
        // Refresh products to show updated stock
        loadProducts();
      }, 2000);
    } catch (error) {
      console.error("Error creating order:", error);
      const errorMessage =
        error.response?.data?.message || "Order creation failed. Please try again.";
      showMessage(`❌ ${errorMessage}`, "error");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading && pageProducts.length === 0) {
    return (
      <div className="flex min-h-[24rem] items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <Spinner size="lg" label="" />
          <p className="text-label text-ink-muted">Loading products...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Alert System — non-blocking toast so the form stays usable */}
      {alert.show && (
        <div className="fixed right-4 top-24 z-toast w-[min(24rem,calc(100vw-2rem))]">
          <div
            role="status"
            className={cn(
              "flex items-start gap-3 rounded-card border px-4 py-3 shadow-lift backdrop-blur-glass",
              alert.type === "success" && "border-state-success/30 bg-state-success/10 text-state-success",
              alert.type === "error" && "border-state-danger/30 bg-state-danger/10 text-state-danger",
              alert.type === "warning" && "border-state-warning/30 bg-state-warning/10 text-state-warning",
              alert.type === "info" && "border-state-info/30 bg-state-info/10 text-state-info"
            )}
          >
            <span className="mt-0.5 shrink-0" aria-hidden="true">
              {alert.type === "success" ? (
                <CheckCircle className="h-4 w-4" />
              ) : (
                <AlertCircle className="h-4 w-4" />
              )}
            </span>
            <span className="flex-1 text-label font-medium">{alert.message}</span>
            <IconButton
              label="Dismiss notification"
              size="sm"
              onClick={() => setAlert({ show: false, message: "", type: "" })}
            >
              <X />
            </IconButton>
          </div>
        </div>
      )}

      {/* Header */}
      <SectionHeader
        level={1}
        eyebrow="Orders"
        title="Create New Order"
        description="Add products and customer details to create an order."
        actions={
          <>
            <Badge tone="accent" size="md">
              {getTotalItems()} items
            </Badge>
            <Badge tone="success" size="md">
              {formatCurrency(getTotalAmount())}
            </Badge>
          </>
        }
      />

      {/* 1 — Customer Information */}
      <Panel>
        <div className="mb-5 flex items-center gap-3">
          <StepMarker step={1} />
          <h2 className="text-h3 font-semibold text-ink">Customer Information</h2>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input
            label="Customer Name *"
            type="text"
            value={order.customerName}
            onChange={(e) => setOrder({ ...order, customerName: e.target.value })}
            placeholder="Enter customer name"
            required
          />
          <Input
            label="Customer Email *"
            type="email"
            value={order.customerEmail}
            onChange={(e) => setOrder({ ...order, customerEmail: e.target.value })}
            placeholder="customer@example.com"
            required
          />
          <div className="sm:col-span-2">
            <Textarea
              label="Shipping Address *"
              value={order.shippingAddress}
              onChange={(e) => setOrder({ ...order, shippingAddress: e.target.value })}
              rows={3}
              placeholder="Enter complete shipping address"
              required
            />
          </div>
        </div>
      </Panel>

      {/* 2 — Product Selection */}
      <Panel>
        <div className="mb-5 flex items-center gap-3">
          <StepMarker step={2} />
          <h2 className="text-h3 font-semibold text-ink">Select Products</h2>
        </div>

        {/* Filters */}
        <div className="mb-6 grid grid-cols-1 gap-3 rounded-field border border-white/[0.06] bg-surface-inset/50 p-4 sm:grid-cols-2 lg:grid-cols-4">
          <Input
            label="Search"
            type="text"
            placeholder="Search products..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            leadingIcon={<Search className="h-4 w-4" />}
          />
          <Input
            label="Category"
            type="text"
            placeholder="Filter by category..."
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
          />
          <label className="block">
            <span className="mb-1.5 block text-label font-medium text-ink-muted">Sort by</span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className={fieldBase}
            >
              <option value="name-asc">Name (A-Z)</option>
              <option value="name-desc">Name (Z-A)</option>
              <option value="price-asc">Price (Low-High)</option>
              <option value="price-desc">Price (High-Low)</option>
              <option value="stock-asc">Stock (Low-High)</option>
              <option value="stock-desc">Stock (High-Low)</option>
            </select>
          </label>
          <div className="flex items-end">
            <Button variant="secondary" className="w-full" onClick={clearFilters}>
              Clear Filters
            </Button>
          </div>
        </div>

        {/* Products Grid */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 xl:grid-cols-3">
          {pageProducts.length > 0 ? (
            pageProducts.map((product) => {
              const inOrder = order.orderItems.some((item) => item.productId === product.id);

              return (
                <Card key={product.id} padding="md" className="flex flex-col">
                  <div className="mb-4">
                    <h3 className="mb-1 text-body font-semibold text-ink">{product.name}</h3>
                    <p className="mb-3 line-clamp-2 text-label text-ink-muted">
                      {product.description}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <Badge tone="success" size="md">
                        {formatCurrency(product.price)}
                      </Badge>
                      <Badge tone="accent" size="md">
                        {product.category}
                      </Badge>
                      {product.stockQuantity === 0 ? (
                        <StatusPill kind="stock" status="Critical" label="Out of Stock" />
                      ) : (
                        <Badge tone="neutral" size="md">
                          {product.stockQuantity} in stock
                        </Badge>
                      )}
                    </div>
                  </div>

                  <div className="mt-auto flex justify-end">
                    {product.stockQuantity > 0 ? (
                      <Button
                        size="sm"
                        onClick={() => addItem(product)}
                        disabled={inOrder}
                      >
                        {inOrder ? "Added ✓" : "Add to Order"}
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
                icon={Package}
                title="No products found"
                description={
                  meta.totalElements === 0 && !searchTerm && !categoryFilter
                    ? "No products available in the database"
                    : "Try adjusting your search or filters"
                }
                action={
                  meta.totalElements === 0 && !searchTerm && !categoryFilter ? (
                    <Button onClick={loadProducts}>Retry Loading</Button>
                  ) : null
                }
              />
            </div>
          )}
        </div>

        {/* Server-side pagination */}
        <div className="mt-6 flex flex-col items-center justify-between gap-3 border-t border-white/[0.06] pt-4 sm:flex-row">
          <p className="text-label text-ink-muted">
            Page {Math.min(meta.page + 1, Math.max(meta.totalPages, 1))} of{" "}
            {Math.max(meta.totalPages, 1)}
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

      {/* 3 — Order Summary */}
      <Panel>
        <div className="mb-5 flex items-center gap-3">
          <StepMarker step={3} />
          <h2 className="text-h3 font-semibold text-ink">
            Order Summary ({order.orderItems.length} items)
          </h2>
        </div>

        {order.orderItems.length === 0 ? (
          <EmptyState
            icon={ShoppingCart}
            title="No items selected yet"
            description="Add products from above to create your order"
          />
        ) : (
          <div className="flex flex-col gap-3">
            {order.orderItems.map((item) => {
              const product = catalog[item.productId];
              if (!product) return null;

              return (
                <div
                  key={item.productId}
                  className="rounded-field border border-white/[0.06] bg-surface-inset/50 p-4"
                >
                  <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                    <div className="min-w-0 flex-1">
                      <h4 className="mb-1 font-semibold text-ink">{product.name}</h4>
                      <p className="mb-2 text-label text-ink-muted">{product.description}</p>
                      <span className="text-label font-medium text-state-success">
                        {formatCurrency(product.price)} each
                      </span>
                    </div>
                    <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
                      <div className="flex items-center gap-2">
                        <label
                          htmlFor={`qty-${item.productId}`}
                          className="text-label font-medium text-ink-muted"
                        >
                          Qty:
                        </label>
                        <input
                          id={`qty-${item.productId}`}
                          type="number"
                          min="1"
                          max={product.stockQuantity}
                          value={item.quantity}
                          onChange={(e) => updateQuantity(item.productId, e.target.value)}
                          className="w-20 rounded-field border border-white/10 bg-surface-inset/80 px-2 py-1 text-center text-label text-ink focus:border-accent-soft focus:outline-none focus:ring-2 focus:ring-accent-soft/30"
                        />
                        <span className="text-caption text-ink-subtle">
                          max: {product.stockQuantity}
                        </span>
                      </div>
                      <div className="font-semibold text-ink sm:ml-0">
                        {formatCurrency(product.price * item.quantity)}
                      </div>
                      <Button
                        size="sm"
                        variant="danger"
                        onClick={() => removeItem(item.productId)}
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Remove
                      </Button>
                    </div>
                  </div>
                </div>
              );
            })}

            <div className="mt-3 border-t border-white/[0.06] pt-4">
              <div className="flex flex-col items-start justify-between gap-2 sm:flex-row sm:items-center">
                <span className="text-h3 font-semibold text-ink">Order Total:</span>
                <span className="text-h1 font-semibold text-state-success">
                  {formatCurrency(getTotalAmount())}
                </span>
              </div>
            </div>
          </div>
        )}
      </Panel>

      {/* Submit Button */}
      <div className="flex justify-center">
        <Button
          size="lg"
          onClick={handleSubmit}
          disabled={order.orderItems.length === 0 || submitting}
          loading={submitting}
          className="min-w-[14rem]"
        >
          {submitting ? "Processing..." : `Place Order • ${formatCurrency(getTotalAmount())}`}
        </Button>
      </div>
    </div>
  );
};

export default CreateOrder;
