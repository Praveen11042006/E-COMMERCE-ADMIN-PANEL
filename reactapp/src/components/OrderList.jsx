import React, { useEffect, useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import {
  fetchOrdersPaged,
  fetchOrderStats,
  exportOrdersCsv,
  updateOrderStatus,
  deleteOrder,
} from "../utils/api";
import {
  Package,
  Truck,
  CheckCircle,
  Trash2,
  Search,
  Filter,
  Eye,
  DollarSign,
  User,
  MapPin,
  Clock,
  RefreshCw,
  Download,
  Mail,
  Phone,
  AlertCircle,
  TrendingUp,
  ShoppingCart,
  X,
} from "lucide-react";
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  IconButton,
  Input,
  Panel,
  SectionHeader,
  Spinner,
  StatusPill,
} from "../design/primitives";
import { formatCurrency } from "../design/lib/format";
import { cn } from "../design/lib/cn";

const fieldBase =
  "w-full rounded-field border border-white/10 bg-surface-inset/80 px-3 py-2.5 " +
  "text-body text-ink transition-colors focus:border-accent-soft focus:outline-none " +
  "focus:ring-2 focus:ring-accent-soft/30";

const money = (value) =>
  formatCurrency(value, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const KPI_TILES = [
  { key: "total", label: "Total Orders", icon: ShoppingCart, tone: "text-accent-soft", bg: "bg-accent/15" },
  { key: "pending", label: "Pending", icon: Clock, tone: "text-state-warning", bg: "bg-state-warning/15" },
  { key: "shipped", label: "Shipped", icon: Truck, tone: "text-state-info", bg: "bg-state-info/15" },
  { key: "delivered", label: "Delivered", icon: CheckCircle, tone: "text-state-success", bg: "bg-state-success/15" },
];

const OrderList = ({ onViewOrder }) => {
  // State management
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  // Phase 10C: the search runs on the server, so the term is debounced to
  // avoid firing one request per keystroke.
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [dateFilter, setDateFilter] = useState("ALL");
  const [amountFilter, setAmountFilter] = useState("ALL");
  const [currentPage, setCurrentPage] = useState(1);
  const [sortBy, setSortBy] = useState("orderDate");
  const [sortOrder, setSortOrder] = useState("desc");
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);
  // Phase 10C: server-side pagination state.
  const [totalPages, setTotalPages] = useState(0);
  const [totalElements, setTotalElements] = useState(0);
  const [stats, setStats] = useState({
    total: 0,
    pending: 0,
    shipped: 0,
    delivered: 0,
    totalRevenue: 0,
    averageOrderValue: 0,
  });

  const ordersPerPage = 8;
  const navigate = useNavigate();

  // Helper functions
  const extractData = useCallback((resp) => {
    if (!resp) return resp;
    if (resp.data !== undefined) return resp.data;
    return resp;
  }, []);

  /**
   * Maps the server-side order DTO onto the shape this component renders.
   * The DTO carries flattened items (productName) instead of the nested
   * product entity, so the item list is rebuilt here.
   */
  const normalizeOrders = useCallback(
    (raw) =>
      Array.isArray(raw)
        ? raw.map((o) => ({
            ...o,
            id: o.id || o._id || o.orderId,
            totalAmount: parseFloat(o.totalAmount) || 0,
            orderDate: o.orderDate || new Date().toISOString(),
            orderItems: Array.isArray(o.items)
              ? o.items.map((item, index) => ({
                  ...item,
                  id: item.id ?? index,
                  quantity: item.quantity || 0,
                  priceAtPurchase: parseFloat(item.priceAtPurchase) || 0,
                  product: { name: item.productName || "Product" },
                }))
              : [],
          }))
        : [],
    []
  );

  /**
   * Builds the query parameters for the paged endpoint from the current
   * filter/sort state. The date and amount filters are translated into the
   * range parameters the backend understands.
   */
  const buildQueryParams = useCallback(() => {
    const params = {
      page: currentPage - 1, // the API is 0-based, the UI is 1-based
      size: ordersPerPage,
      sort: `${sortBy},${sortOrder}`,
    };

    if (statusFilter !== "ALL") params.status = statusFilter;
    if (debouncedSearch.trim()) params.search = debouncedSearch.trim();

    // Date filter -> [dateFrom, dateTo] range.
    if (dateFilter !== "ALL") {
      const now = new Date();
      let from = null;
      if (dateFilter === "TODAY") {
        from = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      } else if (dateFilter === "WEEK") {
        from = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      } else if (dateFilter === "MONTH") {
        from = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
      }
      if (from) {
        params.dateFrom = from.toISOString().slice(0, 10);
        params.dateTo = now.toISOString().slice(0, 10);
      }
    }

    // Amount filter -> [minAmount, maxAmount] range (same thresholds as before).
    if (amountFilter === "LOW") {
      params.maxAmount = 500;
    } else if (amountFilter === "MEDIUM") {
      params.minAmount = 500;
      params.maxAmount = 1500;
    } else if (amountFilter === "HIGH") {
      params.minAmount = 1500;
    }

    return params;
  }, [currentPage, sortBy, sortOrder, statusFilter, debouncedSearch, dateFilter, amountFilter]);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetchOrdersPaged(buildQueryParams());
      const data = extractData(res);
      const normalizedData = normalizeOrders(data?.content ?? []);
      setOrders(normalizedData);
      setTotalPages(data?.totalPages ?? 0);
      setTotalElements(data?.totalElements ?? 0);
    } catch (err) {
      console.error("Error fetching orders:", err);
      setError("Failed to load orders. Please check your connection and try again.");
      setOrders([]);
      setTotalPages(0);
      setTotalElements(0);
    } finally {
      setLoading(false);
    }
  }, [extractData, normalizeOrders, buildQueryParams]);

  /**
   * The KPI cards must show the numbers of the WHOLE data set, not of the
   * current page, so they come from the dedicated stats endpoint.
   */
  const loadStats = useCallback(async () => {
    try {
      const res = await fetchOrderStats();
      const data = extractData(res);
      setStats({
        total: data?.total ?? 0,
        pending: data?.pending ?? 0,
        shipped: data?.shipped ?? 0,
        delivered: data?.delivered ?? 0,
        cancelled: data?.cancelled ?? 0,
        totalRevenue: data?.totalRevenue ?? 0,
        averageOrderValue: data?.averageOrderValue ?? 0,
      });
    } catch (err) {
      console.error("Error fetching order stats:", err);
    }
  }, [extractData]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  // Debounce the search term — the server does the filtering, so a request
  // per keystroke would be wasteful.
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(searchTerm), 350);
    return () => clearTimeout(timer);
  }, [searchTerm]);

  // Changing a filter or the sort order invalidates the current page —
  // jump back to the first page so the user never lands on an empty one.
  useEffect(() => {
    setCurrentPage(1);
  }, [debouncedSearch, statusFilter, dateFilter, amountFilter, sortBy, sortOrder]);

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

  const handleUpdateStatus = async (e, id, status) => {
    if (e) e.stopPropagation();
    try {
      setActionLoading(true);
      await updateOrderStatus(id, status);
      setOrders((prevOrders) =>
        prevOrders.map((order) => (order.id === id ? { ...order, status } : order))
      );
      setSuccessMessage(`Order #${id} status updated to ${status}`);
      setTimeout(loadOrders, 1000);
    } catch (err) {
      console.error("Error updating order status:", err);
      setError("Failed to update order status. Please try again.");
    } finally {
      setActionLoading(false);
    }
  };

  const handleDeleteOrder = async (e, id) => {
    if (e) e.stopPropagation();
    if (window.confirm("Are you sure you want to delete this order? This action cannot be undone.")) {
      try {
        setActionLoading(true);
        await deleteOrder(id);
        setOrders((prevOrders) => prevOrders.filter((order) => order.id !== id));
        setSuccessMessage(`Order #${id} deleted successfully`);
      } catch (err) {
        console.error("Error deleting order:", err);
        setError("Failed to delete order. Please try again.");
      } finally {
        setActionLoading(false);
      }
    }
  };

  const handleViewDetails = (e, id) => {
    if (e) e.stopPropagation();
    if (onViewOrder) onViewOrder(id);
    navigate(`/admin/orders/${id}`);
  };

  const handleExportOrders = useCallback(async () => {
    try {
      // Phase 10C: the export is produced by the server for ALL orders
      // matching the current filters (not only the rows of this page).
      const params = buildQueryParams();
      delete params.page;
      delete params.size;

      const res = await exportOrdersCsv(params);
      const blob = new Blob([res.data], { type: "text/csv" });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `orders-export-${new Date().toISOString().split("T")[0]}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
      setSuccessMessage("Orders exported to CSV successfully");
    } catch (err) {
      console.error("Error exporting orders:", err);
      setError("Failed to export orders. Please try again.");
    }
  }, [buildQueryParams]);

  const clearAllFilters = () => {
    setSearchTerm("");
    setStatusFilter("ALL");
    setDateFilter("ALL");
    setAmountFilter("ALL");
    setSortBy("orderDate");
    setSortOrder("desc");
  };

  if (loading) {
    return (
      <div className="flex min-h-[24rem] items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <Spinner size="lg" label="" />
          <p className="text-label text-ink-muted">Loading orders...</p>
        </div>
      </div>
    );
  }

  if (error && orders.length === 0) {
    return (
      <ErrorState
        title="Unable to Load Orders"
        message={error}
        onRetry={loadOrders}
        retryLabel="Try Again"
        className="mx-auto mt-10 max-w-xl"
      />
    );
  }

  return (
    <div className="space-y-6">
      <SectionHeader
        level={1}
        eyebrow="Operations"
        title="Order Management"
        description="Manage your e-commerce orders."
        actions={
          <>
            <Button
              variant="secondary"
              size="sm"
              onClick={loadOrders}
              disabled={loading || actionLoading}
            >
              <RefreshCw
                className={cn("h-4 w-4", (loading || actionLoading) && "animate-spin motion-reduce:animate-none")}
                aria-hidden="true"
              />
              Refresh
            </Button>
            <Button
              size="sm"
              onClick={handleExportOrders}
              disabled={orders.length === 0}
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              Export CSV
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

      {/* Statistics */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
        {KPI_TILES.map(({ key, label, icon, tone, bg }) => {
          const TileIcon = icon;

          return (
          <Card key={key} padding="sm" className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="truncate text-caption text-ink-subtle">{label}</p>
              <p className={cn("text-metric font-semibold leading-tight", tone)}>
                {stats[key]}
              </p>
            </div>
            <span aria-hidden="true" className={cn("flex h-9 w-9 items-center justify-center rounded-field", bg, tone)}>
              <TileIcon className="h-4 w-4" />
            </span>
          </Card>
          );
        })}

        <Card padding="sm" className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate text-caption text-ink-subtle">Revenue</p>
            <p className="truncate text-h3 font-semibold leading-tight text-state-success">
              {money(stats.totalRevenue)}
            </p>
          </div>
          <span aria-hidden="true" className="flex h-9 w-9 items-center justify-center rounded-field bg-state-success/15 text-state-success">
            <DollarSign className="h-4 w-4" />
          </span>
        </Card>

        <Card padding="sm" className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate text-caption text-ink-subtle">Avg Order</p>
            <p className="truncate text-h3 font-semibold leading-tight text-accent-soft">
              {money(stats.averageOrderValue)}
            </p>
          </div>
          <span aria-hidden="true" className="flex h-9 w-9 items-center justify-center rounded-field bg-accent/15 text-accent-soft">
            <TrendingUp className="h-4 w-4" />
          </span>
        </Card>
      </div>

      {/* Search and Filters */}
      <Panel>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-h3 font-semibold text-ink">Search &amp; Filters</h2>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setShowAdvancedFilters(!showAdvancedFilters)}
            aria-expanded={showAdvancedFilters}
          >
            <Filter className="h-4 w-4" aria-hidden="true" />
            {showAdvancedFilters ? "Hide" : "Show"} Advanced
          </Button>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-4">
          <div className="lg:col-span-2">
            <Input
              label="Search orders"
              type="text"
              placeholder="Search orders, customers, emails..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              leadingIcon={<Search className="h-4 w-4" />}
            />
          </div>

          <label className="block">
            <span className="mb-1.5 block text-label font-medium text-ink-muted">Status</span>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className={fieldBase}
            >
              <option value="ALL">All Status</option>
              <option value="PENDING">Pending</option>
              <option value="SHIPPED">Shipped</option>
              <option value="DELIVERED">Delivered</option>
              <option value="CANCELLED">Cancelled</option>
            </select>
          </label>

          <label className="block">
            <span className="mb-1.5 block text-label font-medium text-ink-muted">Sort</span>
            <select
              value={`${sortBy}-${sortOrder}`}
              onChange={(e) => {
                const [field, order] = e.target.value.split("-");
                setSortBy(field);
                setSortOrder(order);
              }}
              className={fieldBase}
            >
              <option value="orderDate-desc">Newest First</option>
              <option value="orderDate-asc">Oldest First</option>
              <option value="totalAmount-desc">Highest Amount</option>
              <option value="totalAmount-asc">Lowest Amount</option>
              <option value="customerName-asc">Customer A-Z</option>
              <option value="customerName-desc">Customer Z-A</option>
            </select>
          </label>
        </div>

        {showAdvancedFilters && (
          <div className="mt-4 grid grid-cols-1 gap-3 border-t border-white/[0.06] pt-4 md:grid-cols-3">
            <label className="block">
              <span className="mb-1.5 block text-label font-medium text-ink-muted">Date</span>
              <select
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value)}
                className={fieldBase}
              >
                <option value="ALL">All Time</option>
                <option value="TODAY">Today</option>
                <option value="WEEK">This Week</option>
                <option value="MONTH">This Month</option>
              </select>
            </label>

            <label className="block">
              <span className="mb-1.5 block text-label font-medium text-ink-muted">Amount</span>
              <select
                value={amountFilter}
                onChange={(e) => setAmountFilter(e.target.value)}
                className={fieldBase}
              >
                <option value="ALL">All Amounts</option>
                <option value="LOW">Under ₹500</option>
                <option value="MEDIUM">₹500 - ₹1500</option>
                <option value="HIGH">Above ₹1500</option>
              </select>
            </label>

            <div className="flex items-end">
              <Button variant="secondary" className="w-full" onClick={clearAllFilters}>
                Clear All Filters
              </Button>
            </div>
          </div>
        )}
      </Panel>

      {/* Orders Count */}
      {orders.length > 0 && (
        <div className="text-label text-ink-muted">
          Showing {(currentPage - 1) * ordersPerPage + 1} to{" "}
          {Math.min(currentPage * ordersPerPage, totalElements)} of {totalElements} orders
          {totalElements !== stats.total && (
            <span className="text-accent-soft"> (filtered from {stats.total} total)</span>
          )}
        </div>
      )}

      {/* Orders Grid */}
      {orders.length === 0 ? (
        <Panel>
          <EmptyState
            icon={Package}
            title={stats.total === 0 ? "No orders yet" : "No orders match your filters"}
            description={
              stats.total === 0
                ? "When you receive orders, they will appear here."
                : "Try adjusting your search criteria or clearing filters."
            }
            action={
              stats.total > 0 ? (
                <Button
                  onClick={() => {
                    setSearchTerm("");
                    setStatusFilter("ALL");
                    setDateFilter("ALL");
                    setAmountFilter("ALL");
                  }}
                >
                  Clear Filters
                </Button>
              ) : null
            }
          />
        </Panel>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {orders.map((order) => (
            <Card
              key={order.id}
              padding="none"
              interactive
              className="flex flex-col overflow-hidden"
              data-testid={`order-card-${order.id}`}
            >
              {/* Order Header */}
              <div className="flex items-start justify-between gap-2 border-b border-white/[0.06] bg-surface-inset/50 px-4 py-3">
                <div className="min-w-0">
                  <h3 className="truncate text-body font-semibold text-ink">#{order.id}</h3>
                  <p className="text-caption text-ink-subtle">
                    {new Date(order.orderDate).toLocaleDateString("en-GB", {
                      day: "2-digit",
                      month: "short",
                      year: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </p>
                </div>
                <StatusPill status={order.status} />
              </div>

              {/* Order Content */}
              <div className="flex flex-1 flex-col px-4 py-3">
                <div className="mb-3 space-y-1">
                  <div className="flex items-center gap-2">
                    <User className="h-3.5 w-3.5 shrink-0 text-ink-subtle" aria-hidden="true" />
                    <span className="truncate text-label font-medium text-ink">
                      {order.customerName}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Mail className="h-3.5 w-3.5 shrink-0 text-ink-subtle" aria-hidden="true" />
                    <span className="truncate text-caption text-ink-muted">
                      {order.customerEmail}
                    </span>
                  </div>
                  {order.customerPhone && (
                    <div className="flex items-center gap-2">
                      <Phone className="h-3.5 w-3.5 shrink-0 text-ink-subtle" aria-hidden="true" />
                      <span className="truncate text-caption text-ink-muted">
                        {order.customerPhone}
                      </span>
                    </div>
                  )}
                  <div className="flex items-start gap-2">
                    <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ink-subtle" aria-hidden="true" />
                    <span className="line-clamp-2 text-caption leading-relaxed text-ink-muted">
                      {order.shippingAddress}
                    </span>
                  </div>
                </div>

                {/* Order Summary */}
                <div className="mt-auto border-t border-white/[0.06] pt-3">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <span className="text-body font-semibold text-state-success">
                      {money(order.totalAmount)}
                    </span>
                    <span className="text-caption text-ink-subtle">
                      {order.orderItems?.length || 0} items
                    </span>
                  </div>

                  {order.orderItems?.length > 0 && (
                    <div>
                      <p className="mb-1 text-caption font-medium text-ink-muted">Items:</p>
                      <div className="space-y-0.5 text-caption text-ink-muted">
                        {order.orderItems.slice(0, 2).map((item, index) => (
                          <div key={item.id || index} className="truncate">
                            {item.product?.name || "Product"} × {item.quantity} (₹
                            {item.priceAtPurchase || item.price || 0})
                          </div>
                        ))}
                        {order.orderItems.length > 2 && (
                          <div className="italic text-ink-subtle">
                            +{order.orderItems.length - 2} more items
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {/* Action Buttons */}
                <div className="mt-3 space-y-2">
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      className="flex-1"
                      onClick={(e) => handleViewDetails(e, order.id)}
                      data-testid={`view-button-${order.id}`}
                    >
                      <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                      View Details
                    </Button>
                    <IconButton
                      variant="danger"
                      size="sm"
                      label="Delete Order"
                      onClick={(e) => handleDeleteOrder(e, order.id)}
                      disabled={actionLoading}
                    >
                      <Trash2 />
                    </IconButton>
                  </div>

                  {/* Status Action Buttons */}
                  <div className="flex gap-1">
                    {order.status === "PENDING" && (
                      <>
                        <Button
                          size="sm"
                          variant="secondary"
                          className="flex-1"
                          onClick={(e) => handleUpdateStatus(e, order.id, "SHIPPED")}
                          disabled={actionLoading}
                        >
                          <Truck className="h-3.5 w-3.5" aria-hidden="true" />
                          Ship
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="flex-1"
                          onClick={(e) => handleUpdateStatus(e, order.id, "CANCELLED")}
                          disabled={actionLoading}
                        >
                          <X className="h-3.5 w-3.5" aria-hidden="true" />
                          Cancel
                        </Button>
                      </>
                    )}
                    {order.status === "SHIPPED" && (
                      <>
                        <Button
                          size="sm"
                          variant="success"
                          className="flex-1"
                          onClick={(e) => handleUpdateStatus(e, order.id, "DELIVERED")}
                          disabled={actionLoading}
                        >
                          <CheckCircle className="h-3.5 w-3.5" aria-hidden="true" />
                          Deliver
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="flex-1"
                          onClick={(e) => handleUpdateStatus(e, order.id, "CANCELLED")}
                          disabled={actionLoading}
                        >
                          <X className="h-3.5 w-3.5" aria-hidden="true" />
                          Cancel
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <Panel padded={false} bodyClassName="p-3">
          <div className="flex flex-col items-center gap-3 sm:flex-row sm:justify-between">
            <p className="text-label text-ink-muted">
              Page {currentPage} of {totalPages}
            </p>

            <div className="flex flex-wrap items-center justify-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                data-testid="page-prev"
                disabled={currentPage === 1}
                onClick={() => setCurrentPage((prev) => Math.max(prev - 1, 1))}
              >
                Previous
              </Button>

              <div className="flex gap-1">
                {Array.from({ length: Math.min(7, totalPages) }, (_, i) => {
                  let pageNum;
                  if (totalPages <= 7) {
                    pageNum = i + 1;
                  } else if (currentPage <= 4) {
                    pageNum = i + 1;
                  } else if (currentPage >= totalPages - 3) {
                    pageNum = totalPages - 6 + i;
                  } else {
                    pageNum = currentPage - 3 + i;
                  }

                  const isCurrent = currentPage === pageNum;

                  return (
                    <button
                      key={pageNum}
                      type="button"
                      onClick={() => setCurrentPage(pageNum)}
                      aria-label={`Go to page ${pageNum}`}
                      aria-current={isCurrent ? "page" : undefined}
                      className={cn(
                        "inline-flex h-9 min-w-9 items-center justify-center rounded-field px-2 text-label transition-colors",
                        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-soft",
                        "focus-visible:ring-offset-2 focus-visible:ring-offset-surface-1",
                        isCurrent
                          ? "bg-accent font-semibold text-white shadow-panel"
                          : "text-ink-muted hover:bg-white/5 hover:text-ink"
                      )}
                    >
                      {pageNum}
                    </button>
                  );
                })}
              </div>

              <Button
                variant="secondary"
                size="sm"
                data-testid="page-next"
                disabled={currentPage === totalPages}
                onClick={() => setCurrentPage((prev) => Math.min(prev + 1, totalPages))}
              >
                Next
              </Button>
            </div>
          </div>
        </Panel>
      )}
    </div>
  );
};

export default OrderList;
