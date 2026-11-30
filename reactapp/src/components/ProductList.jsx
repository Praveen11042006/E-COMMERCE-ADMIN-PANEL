import React, { useCallback, useEffect, useState, useMemo } from "react";
import {
  Search,
  Filter,
  X,
  Edit3,
  Trash2,
  Save,
  XCircle,
  Package,
  TrendingUp,
  AlertCircle,
  CheckCircle,
} from "lucide-react";
import {
  fetchProductsPaged,
  fetchProductStats,
  deleteProduct,
  updateProduct,
} from "../utils/api";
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
} from "../design/primitives";
import { formatCurrency } from "../design/lib/format";
import { cn } from "../design/lib/cn";

const PAGE_SIZE = 20;
const SORT_MAP = {
  "name-asc": "name,asc",
  "name-desc": "name,desc",
  "price-asc": "price,asc",
  "price-desc": "price,desc",
  "stock-asc": "stockQuantity,asc",
  "stock-desc": "stockQuantity,desc",
};

const EMPTY_EDIT = {
  name: "",
  description: "",
  price: "",
  category: "",
  stockQuantity: "",
  imageUrl: "",
};

/* KPI tiles: whole-table statistics, independent of the current page. */
const STAT_TILES = [
  { key: "totalProducts", label: "Total", icon: Package, tone: "accent" },
  { key: "inStock", label: "In Stock", icon: CheckCircle, tone: "success" },
  { key: "outOfStock", label: "Out of Stock", icon: AlertCircle, tone: "danger" },
  { key: "lowStock", label: "Low Stock", icon: TrendingUp, tone: "warning" },
];

const TILE_TONES = {
  accent: "bg-accent/15 text-accent-soft",
  success: "bg-state-success/15 text-state-success",
  danger: "bg-state-danger/15 text-state-danger",
  warning: "bg-state-warning/15 text-state-warning",
};

const ProductList = () => {
  const [pageProducts, setPageProducts] = useState([]);
  const [meta, setMeta] = useState({
    page: 0,
    totalPages: 0,
    totalElements: 0,
    first: true,
    last: true,
  });
  const [stats, setStats] = useState({
    totalProducts: 0,
    inStock: 0,
    outOfStock: 0,
    lowStock: 0,
    totalValue: 0,
  });
  const [page, setPage] = useState(0);
  const [editingId, setEditingId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [alert, setAlert] = useState({ show: false, message: "", type: "" });
  const [editData, setEditData] = useState(EMPTY_EDIT);

  // Same filter states as CreateOrder
  const [searchTerm, setSearchTerm] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [sortBy, setSortBy] = useState("name-asc");
  const [showFilters, setShowFilters] = useState(false);

  // Filters, sorting and paging are applied by the server (Phase 13B completion).
  const loadProducts = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetchProductsPaged({
        page,
        size: PAGE_SIZE,
        sort: SORT_MAP[sortBy] || "name,asc",
        search: searchTerm.trim() || undefined,
        category: categoryFilter.trim() || undefined,
      });
      const data = res.data || {};
      const content = Array.isArray(data.content) ? data.content : [];
      // Deleting the last row of the final page leaves an empty page: step back.
      if (content.length === 0 && page > 0 && (data.totalElements ?? 0) > 0) {
        setPage((p) => Math.max(0, p - 1));
        return;
      }
      setPageProducts(content);
      setMeta({
        page: data.page ?? page,
        totalPages: data.totalPages ?? 0,
        totalElements: data.totalElements ?? 0,
        first: data.first ?? true,
        last: data.last ?? true,
      });
    } catch (error) {
      console.error("Error loading products:", error);
      showMessage("❌ Failed to load products", "error");
      setPageProducts([]);
    } finally {
      setLoading(false);
    }
  }, [page, sortBy, searchTerm, categoryFilter]);

  const loadStats = useCallback(async () => {
    try {
      const res = await fetchProductStats();
      const data = res.data || {};
      setStats({
        totalProducts: data.totalProducts ?? 0,
        inStock: data.inStock ?? 0,
        outOfStock: data.outOfStock ?? 0,
        lowStock: data.lowStock ?? 0,
        totalValue: data.totalValue ?? 0,
      });
    } catch (error) {
      console.error("Error loading product stats:", error);
    }
  }, []);

  // Debounce typing; page 1 changes and sort changes reload straight away.
  useEffect(() => {
    const timer = setTimeout(loadProducts, 300);
    return () => clearTimeout(timer);
  }, [loadProducts]);

  // Any filter change restarts at the first page.
  useEffect(() => {
    setPage(0);
  }, [searchTerm, categoryFilter, sortBy]);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  // Category suggestions come from the loaded page only (the catalogue is paged).
  const categories = useMemo(() => {
    return [...new Set(pageProducts.map((p) => p.category))];
  }, [pageProducts]);

  const showMessage = (text, type) => {
    setAlert({ show: true, message: text, type });
    setTimeout(() => {
      setAlert({ show: false, message: "", type: "" });
    }, 3000);
  };

  const clearFilters = () => {
    setSearchTerm("");
    setCategoryFilter("");
    setSortBy("name-asc");
  };

  const handleDelete = async (id) => {
    const product = pageProducts.find((p) => p.id === id);
    if (window.confirm(`Are you sure you want to delete "${product?.name}"?`)) {
      try {
        await deleteProduct(id);
        showMessage(`✅ ${product?.name} deleted successfully`, "success");
        await Promise.all([loadProducts(), loadStats()]);
      } catch (error) {
        console.error("Error deleting product:", error);
        showMessage("❌ Failed to delete product", "error");
      }
    }
  };

  const startEdit = (product) => {
    setEditingId(product.id);
    setEditData({
      name: product.name,
      description: product.description,
      price: product.price,
      category: product.category,
      stockQuantity: product.stockQuantity,
      imageUrl: product.imageUrl || "",
    });
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditData(EMPTY_EDIT);
  };

  const handleUpdate = async () => {
    if (!editData.name.trim() || !editData.description.trim() || !editData.category.trim()) {
      showMessage("❌ Please fill in all required fields", "error");
      return;
    }

    if (editData.price <= 0) {
      showMessage("❌ Price must be greater than 0", "error");
      return;
    }

    if (editData.stockQuantity < 0) {
      showMessage("❌ Stock quantity cannot be negative", "error");
      return;
    }

    try {
      const updatedData = {
        ...editData,
        price: parseFloat(editData.price),
        stockQuantity: parseInt(editData.stockQuantity),
      };

      await updateProduct(editingId, updatedData);
      const product = pageProducts.find((p) => p.id === editingId);
      showMessage(`✅ ${product?.name} updated successfully`, "success");
      setEditingId(null);
      await Promise.all([loadProducts(), loadStats()]);
    } catch (error) {
      console.error("Error updating product:", error);
      showMessage("❌ Failed to update product", "error");
    }
  };

  const hasActiveFilters = searchTerm || categoryFilter || sortBy !== "name-asc";

  const inlineField =
    "w-full rounded-field border border-white/10 bg-surface-inset/80 px-2.5 py-1.5 " +
    "text-label text-ink placeholder:text-ink-subtle focus:border-accent-soft " +
    "focus:outline-none focus:ring-2 focus:ring-accent-soft/30";

  const thClass =
    "whitespace-nowrap px-4 py-3 text-left text-caption font-semibold uppercase tracking-wide text-ink-subtle";

  if (loading) {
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
      {/* Alert System */}
      {alert.show && (
        <div className="fixed right-4 top-24 z-toast w-[min(24rem,calc(100vw-2rem))]">
          <div
            role="status"
            className={cn(
              "flex items-center gap-3 rounded-card border px-4 py-3 shadow-lift backdrop-blur-glass",
              alert.type === "success"
                ? "border-state-success/30 bg-state-success/10 text-state-success"
                : "border-state-danger/30 bg-state-danger/10 text-state-danger"
            )}
          >
            <span className="shrink-0" aria-hidden="true">
              {alert.type === "success" ? (
                <CheckCircle size={18} />
              ) : (
                <AlertCircle size={18} />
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

      {/* Header with Statistics */}
      <SectionHeader
        level={1}
        eyebrow="Inventory"
        title="Product Inventory"
        description="Manage your product catalog with ease."
      />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {STAT_TILES.map(({ key, label, icon, tone }) => {
          const TileIcon = icon;

          return (
          <Card key={key} padding="sm" className="flex items-center gap-3">
            <span
              aria-hidden="true"
              className={cn(
                "flex h-9 w-9 shrink-0 items-center justify-center rounded-field",
                TILE_TONES[tone]
              )}
            >
              <TileIcon className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-caption font-medium text-ink-subtle">{label}</p>
              <p className="text-metric font-semibold leading-tight text-ink">
                {stats[key]}
              </p>
            </div>
          </Card>
          );
        })}

        <Card padding="sm" className="col-span-2 flex items-center gap-3 sm:col-span-1">
          <span
            aria-hidden="true"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-field bg-accent-secondary/15 text-accent-secondary"
          >
            <TrendingUp className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-caption font-medium text-ink-subtle">Total Value</p>
            <p className="truncate text-h3 font-semibold leading-tight text-ink">
              {formatCurrency(stats.totalValue)}
            </p>
          </div>
        </Card>
      </div>

      {/* Filters Section */}
      <Panel padded={false} bodyClassName="p-0">
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
          <button
            type="button"
            onClick={() => setShowFilters(!showFilters)}
            aria-expanded={showFilters}
            className="inline-flex items-center gap-2 rounded-field px-1 py-1 text-body font-medium text-ink transition-colors hover:text-accent-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-soft focus-visible:ring-offset-2 focus-visible:ring-offset-surface-1"
          >
            <Filter className="h-4 w-4" aria-hidden="true" />
            <span>Filters &amp; Search</span>
            <span aria-hidden="true" className="text-caption text-ink-subtle">
              {showFilters ? "▲" : "▼"}
            </span>
            {hasActiveFilters && (
              <span
                aria-label="Filters active"
                className="h-2 w-2 rounded-full bg-state-danger"
              />
            )}
          </button>

          <div className="text-label text-ink-muted">
            Showing {meta.totalElements === 0 ? 0 : meta.page * PAGE_SIZE + 1}–
            {meta.page * PAGE_SIZE + pageProducts.length} of {meta.totalElements} products
          </div>
        </div>

        {showFilters && (
          <div className="grid grid-cols-1 gap-3 border-t border-white/[0.06] px-5 py-4 md:grid-cols-2 lg:grid-cols-4">
            <Input
              label="Search"
              type="text"
              placeholder="Search products..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              leadingIcon={<Search className="h-4 w-4" />}
              trailingSlot={
                searchTerm ? (
                  <IconButton
                    label="Clear search"
                    size="sm"
                    onClick={() => setSearchTerm("")}
                  >
                    <X />
                  </IconButton>
                ) : null
              }
            />

            <Input
              label="Category"
              type="text"
              placeholder="Filter by category..."
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              list="categories-list"
              trailingSlot={
                categoryFilter ? (
                  <IconButton
                    label="Clear category filter"
                    size="sm"
                    onClick={() => setCategoryFilter("")}
                  >
                    <X />
                  </IconButton>
                ) : null
              }
            />
            <datalist id="categories-list">
              {categories.map((category) => (
                <option key={category} value={category} />
              ))}
            </datalist>

            <label className="block">
              <span className="mb-1.5 block text-label font-medium text-ink-muted">
                Sort by
              </span>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="w-full rounded-field border border-white/10 bg-surface-inset/80 px-3 py-2.5 text-body text-ink focus:border-accent-soft focus:outline-none focus:ring-2 focus:ring-accent-soft/30"
              >
                <option value="name-asc">Name (A-Z)</option>
                <option value="name-desc">Name (Z-A)</option>
                <option value="price-asc">Price (Low-High)</option>
                <option value="price-desc">Price (High-Low)</option>
                <option value="stock-asc">Stock (Low-High)</option>
                <option value="stock-desc">Stock (High-Low)</option>
              </select>
            </label>

            {hasActiveFilters && (
              <div className="flex items-end">
                <Button variant="secondary" onClick={clearFilters} className="w-full">
                  <X className="h-4 w-4" aria-hidden="true" />
                  Clear Filters
                </Button>
              </div>
            )}
          </div>
        )}
      </Panel>

      {/* Products Table */}
      <Panel
        padded={false}
        bodyClassName="p-0"
        title={`Products (${meta.totalElements})`}
        description={
          meta.totalElements > 0
            ? `Page ${Math.min(meta.page + 1, Math.max(meta.totalPages, 1))} of ${Math.max(
                meta.totalPages,
                1
              )}`
            : undefined
        }
      >
        {pageProducts.length === 0 ? (
          <div className="px-5 py-4">
            <EmptyState
              icon={Package}
              title="No products found"
              description={
                hasActiveFilters
                  ? "Try adjusting your search or filters"
                  : "Start by adding your first product"
              }
              action={
                hasActiveFilters ? (
                  <Button onClick={clearFilters}>
                    <X className="h-4 w-4" aria-hidden="true" />
                    Clear Filters
                  </Button>
                ) : null
              }
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[56rem] border-collapse">
              <thead>
                <tr className="border-y border-white/[0.06] bg-surface-inset/60">
                  <th scope="col" className={thClass}>Product</th>
                  <th scope="col" className={thClass}>Description</th>
                  <th scope="col" className={thClass}>Price</th>
                  <th scope="col" className={thClass}>Category</th>
                  <th scope="col" className={thClass}>Stock</th>
                  <th scope="col" className={thClass}>Image</th>
                  <th scope="col" className={cn(thClass, "text-right")}>Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05]">
                {pageProducts.map((product) => {
                  const isEditing = editingId === product.id;

                  return (
                    <tr
                      key={product.id}
                      className={cn(
                        "transition-colors",
                        isEditing ? "bg-accent/[0.08]" : "hover:bg-white/[0.03]"
                      )}
                    >
                      <td className="whitespace-nowrap px-4 py-3">
                        {isEditing ? (
                          <input
                            value={editData.name}
                            onChange={(e) => setEditData({ ...editData, name: e.target.value })}
                            className={inlineField}
                            placeholder="Product name"
                            aria-label="Product name"
                            required
                          />
                        ) : (
                          <div className="text-label font-semibold text-ink">{product.name}</div>
                        )}
                      </td>

                      <td className="px-4 py-3">
                        {isEditing ? (
                          <textarea
                            value={editData.description}
                            onChange={(e) =>
                              setEditData({ ...editData, description: e.target.value })
                            }
                            className={cn(inlineField, "resize-none")}
                            rows="2"
                            placeholder="Product description"
                            aria-label="Product description"
                            required
                          />
                        ) : (
                          <div className="max-w-[16rem] truncate text-label text-ink-muted">
                            {product.description}
                          </div>
                        )}
                      </td>

                      <td className="whitespace-nowrap px-4 py-3">
                        {isEditing ? (
                          <input
                            type="number"
                            value={editData.price}
                            onChange={(e) => setEditData({ ...editData, price: e.target.value })}
                            className={inlineField}
                            min="0"
                            step="0.01"
                            placeholder="0.00"
                            aria-label="Product price"
                            required
                          />
                        ) : (
                          <Badge tone="success" variant="outline" size="md">
                            {formatCurrency(product.price)}
                          </Badge>
                        )}
                      </td>

                      <td className="whitespace-nowrap px-4 py-3">
                        {isEditing ? (
                          <input
                            value={editData.category}
                            onChange={(e) => setEditData({ ...editData, category: e.target.value })}
                            className={inlineField}
                            placeholder="Category"
                            aria-label="Product category"
                            list="edit-categories-list"
                            required
                          />
                        ) : (
                          <Badge tone="accent" variant="outline" size="md">
                            {product.category}
                          </Badge>
                        )}
                      </td>

                      <td className="whitespace-nowrap px-4 py-3">
                        {isEditing ? (
                          <input
                            type="number"
                            value={editData.stockQuantity}
                            onChange={(e) =>
                              setEditData({ ...editData, stockQuantity: e.target.value })
                            }
                            className={inlineField}
                            min="0"
                            placeholder="0"
                            aria-label="Stock quantity"
                            required
                          />
                        ) : product.stockQuantity === 0 ? (
                          <StatusPill kind="stock" status="Critical" label="Out of Stock" />
                        ) : (
                          <Badge
                            tone={product.stockQuantity <= 10 ? "warning" : "success"}
                            size="md"
                          >
                            {product.stockQuantity}
                          </Badge>
                        )}
                      </td>

                      <td className="whitespace-nowrap px-4 py-3">
                        {isEditing ? (
                          <input
                            value={editData.imageUrl}
                            onChange={(e) => setEditData({ ...editData, imageUrl: e.target.value })}
                            className={inlineField}
                            placeholder="Image URL (optional)"
                            aria-label="Image URL"
                          />
                        ) : (
                          <div className="flex items-center">
                            {product.imageUrl ? (
                              <img
                                src={product.imageUrl}
                                alt={product.name}
                                className="h-10 w-10 rounded-field border border-white/10 object-cover"
                                onError={(e) => {
                                  e.target.style.display = "none";
                                  e.target.nextSibling.style.display = "flex";
                                }}
                              />
                            ) : null}
                            <div
                              className={cn(
                                "h-10 w-10 items-center justify-center rounded-field border border-white/10 bg-surface-inset text-ink-subtle",
                                product.imageUrl ? "hidden" : "flex"
                              )}
                            >
                              <Package size={16} aria-hidden="true" />
                            </div>
                          </div>
                        )}
                      </td>

                      <td className="whitespace-nowrap px-4 py-3">
                        {isEditing ? (
                          <div className="flex justify-end gap-2">
                            <Button size="sm" variant="success" onClick={handleUpdate}>
                              <Save size={14} aria-hidden="true" />
                              Save
                            </Button>
                            <Button size="sm" variant="secondary" onClick={cancelEdit}>
                              <XCircle size={14} aria-hidden="true" />
                              Cancel
                            </Button>
                          </div>
                        ) : (
                          <div className="flex justify-end gap-2">
                            <Button
                              size="sm"
                              variant="secondary"
                              onClick={() => startEdit(product)}
                            >
                              <Edit3 size={14} aria-hidden="true" />
                              Edit
                            </Button>
                            <Button
                              size="sm"
                              variant="danger"
                              onClick={() => handleDelete(product.id)}
                            >
                              <Trash2 size={14} aria-hidden="true" />
                              Delete
                            </Button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      {/* Server-side pagination controls */}
      <div className="flex flex-col items-center justify-between gap-3 sm:flex-row">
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

      {/* Hidden datalist for edit mode categories */}
      <datalist id="edit-categories-list">
        {categories.map((category) => (
          <option key={category} value={category} />
        ))}
      </datalist>
    </div>
  );
};

export default ProductList;
