import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ImageOff, PackageSearch, Sparkles, X } from "lucide-react";
import { fetchProductsPaged, fetchRecommendations } from "../utils/api.js";
import { formatINR } from "../design/lib/format.js";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Input,
  Panel,
  SectionHeader,
  Skeleton,
} from "../design/primitives";

const PAGE_SIZE = 12;

const inr = (n) => formatINR(n);

/**
 * Phase 13B — the customer catalogue now pages and filters on the server
 * (GET /api/products/paged) instead of loading every product into memory.
 */
const UserProductList = () => {
  const [products, setProducts] = useState([]);
  const [recommendations, setRecommendations] = useState([]);
  const [meta, setMeta] = useState({ page: 0, totalPages: 0, totalElements: 0, first: true, last: true });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [page, setPage] = useState(0);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [applied, setApplied] = useState({ search: "", category: "", minPrice: "", maxPrice: "" });

  // Debounce text/number filters, then restart from the first page.
  // Re-applying an identical filter set must be a no-op: otherwise this effect
  // fires once on mount and creates a new `applied` object, which triggers a
  // duplicate fetch and can reset the page (back to 1) while the customer is
  // paginating within the debounce window.
  useEffect(() => {
    const next = {
      search: search.trim(),
      category: category.trim(),
      minPrice: minPrice.trim(),
      maxPrice: maxPrice.trim(),
    };
    if (
      next.search === applied.search &&
      next.category === applied.category &&
      next.minPrice === applied.minPrice &&
      next.maxPrice === applied.maxPrice
    ) {
      return undefined;
    }

    const timer = setTimeout(() => {
      setApplied(next);
      setPage(0);
    }, 350);
    return () => clearTimeout(timer);
  }, [search, category, minPrice, maxPrice, applied]);

  const loadProducts = useCallback(async () => {
    if (applied.minPrice && applied.maxPrice && Number(applied.minPrice) > Number(applied.maxPrice)) {
      setError("Minimum price cannot be greater than maximum price.");
      setProducts([]);
      setMeta({ page: 0, totalPages: 0, totalElements: 0, first: true, last: true });
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError(null);
      const res = await fetchProductsPaged({
        page,
        size: PAGE_SIZE,
        search: applied.search || undefined,
        category: applied.category || undefined,
        minPrice: applied.minPrice || undefined,
        maxPrice: applied.maxPrice || undefined,
      });
      const data = res.data || {};
      setProducts(Array.isArray(data.content) ? data.content : []);
      setMeta({
        page: data.page ?? page,
        totalPages: data.totalPages ?? 0,
        totalElements: data.totalElements ?? 0,
        first: data.first ?? true,
        last: data.last ?? true,
      });
    } catch (err) {
      console.error("loadProducts error", err);
      setError(err.response?.data?.message || "Failed to load products. Please try again later.");
      setProducts([]);
    } finally {
      setLoading(false);
    }
  }, [page, applied]);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  // Recommendations are independent of the catalogue page.
  useEffect(() => {
    fetchRecommendations()
      .then((res) => setRecommendations(res.data?.recommendations || []))
      .catch(() => setRecommendations([]));
  }, []);

  const clearFilters = () => {
    setSearch("");
    setCategory("");
    setMinPrice("");
    setMaxPrice("");
  };

  const hasFilters = Boolean(search || category || minPrice || maxPrice);

  if (loading && products.length === 0) {
    return (
      <div className="space-y-6">
        <div className="space-y-2">
          <Skeleton className="h-8 w-64" />
          <Skeleton className="h-4 w-80" />
        </div>
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {[...Array(6)].map((_, i) => (
            <div
              key={i}
              className="overflow-hidden rounded-card border border-white/[0.06] bg-surface-1"
            >
              <Skeleton className="h-44 w-full rounded-none" />
              <div className="space-y-3 p-4">
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-3 w-full" />
                <Skeleton className="h-5 w-24" />
              </div>
            </div>
          ))}
        </div>
        <p className="sr-only" role="status">
          Loading products
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-7">
      <SectionHeader
        eyebrow="Catalogue"
        title="Explore Our Products"
        description="Search the live catalogue, narrow it down by price and category, then page through the results."
        level={2}
      />

      {/* ---------------- filters ---------------- */}
      <Panel
        padded
        className="border-white/[0.06]"
        title="Filters & search"
        description="Results update from the server as you type."
        actions={
          <Button
            variant="ghost"
            size="sm"
            onClick={clearFilters}
            disabled={!hasFilters}
          >
            <X className="h-4 w-4" aria-hidden="true" />
            Clear filters
          </Button>
        }
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Input
            label="Search products"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search products..."
            containerClassName="sm:col-span-2 lg:col-span-1"
          />
          <Input
            label="Filter by category"
            type="text"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            placeholder="Category"
            containerClassName="sm:col-span-2 lg:col-span-1"
          />
          <Input
            label="Minimum price"
            type="number"
            min="0"
            value={minPrice}
            onChange={(e) => setMinPrice(e.target.value)}
            placeholder="Min price"
          />
          <Input
            label="Maximum price"
            type="number"
            min="0"
            value={maxPrice}
            onChange={(e) => setMaxPrice(e.target.value)}
            placeholder="Max price"
          />
        </div>
      </Panel>

      {error && <ErrorState title="Could not load the catalogue" message={error} />}

      {/* ---------------- recommendations ---------------- */}
      {recommendations.length > 0 && (
        <Panel
          title="Recommended for you"
          description="Picked from your catalogue activity."
          headingLevel={3}
          actions={
            <span className="hidden items-center gap-1.5 text-caption text-ink-subtle sm:inline-flex">
              <Sparkles className="h-3.5 w-3.5 text-accent-secondary" aria-hidden="true" />
              Personalised
            </span>
          }
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {recommendations.slice(0, 4).map((r) => (
              <Card key={r.productId} padding="none" className="overflow-hidden">
                {r.imageUrl ? (
                  <img
                    src={r.imageUrl}
                    alt={r.name}
                    className="h-28 w-full object-cover"
                    onError={(e) => {
                      e.target.style.display = "none";
                    }}
                  />
                ) : (
                  <div className="flex h-28 w-full items-center justify-center bg-surface-inset text-ink-subtle">
                    <ImageOff className="h-5 w-5" aria-hidden="true" />
                    <span className="sr-only">No image</span>
                  </div>
                )}
                <div className="p-3.5">
                  <p className="truncate text-label font-semibold text-ink">{r.name}</p>
                  <p className="mt-1 text-label font-medium text-accent-soft">{inr(r.price)}</p>
                  <p className="mt-1 line-clamp-2 text-caption text-ink-subtle">{r.reason}</p>
                </div>
              </Card>
            ))}
          </div>
        </Panel>
      )}

      {/* ---------------- catalogue ---------------- */}
      {products.length === 0 ? (
        <EmptyState
          icon={PackageSearch}
          title={hasFilters ? "No products match your filters." : "No products found."}
          description={
            hasFilters
              ? "Try a different search term or widen the price range."
              : "The catalogue is empty right now. Check back shortly."
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {products.map((product) => (
            <Card
              key={product.id}
              padding="none"
              interactive
              className="flex flex-col overflow-hidden"
            >
              {/* The image and the name both open the product details page. */}
              <Link
                to={`/user/products/${product.id}`}
                className="block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-soft"
                aria-label={`View details for ${product.name}`}
              >
                {product.imageUrl ? (
                  <img
                    src={product.imageUrl}
                    alt={product.name}
                    className="h-44 w-full object-cover"
                    onError={(e) => {
                      e.target.style.display = "none";
                    }}
                  />
                ) : (
                  <div className="flex h-44 w-full items-center justify-center bg-surface-inset text-ink-subtle">
                    <ImageOff className="h-6 w-6" aria-hidden="true" />
                    <span className="sr-only">No image</span>
                  </div>
                )}
              </Link>

              <div className="flex flex-1 flex-col p-4">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="min-w-0 text-h3 font-semibold leading-snug text-ink">
                    <Link
                      to={`/user/products/${product.id}`}
                      className="rounded-field underline-offset-4 transition-colors hover:text-accent-soft hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-soft"
                    >
                      {product.name}
                    </Link>
                  </h3>
                  {product.category && (
                    <Badge tone="neutral" className="shrink-0">
                      {product.category}
                    </Badge>
                  )}
                </div>

                <p className="mt-2 line-clamp-2 text-label text-ink-muted">
                  {product.description || "No description available"}
                </p>

                <div className="mt-auto flex items-end justify-between gap-3 pt-4">
                  <p className="text-h2 font-semibold text-ink">{inr(product.price)}</p>
                  <Badge tone={product.stockQuantity > 0 ? "success" : "danger"}>
                    {product.stockQuantity > 0
                      ? `${product.stockQuantity} in stock`
                      : "Out of stock"}
                  </Badge>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* ---------------- server-side pagination ---------------- */}
      <div className="flex flex-col items-center justify-between gap-4 border-t border-white/[0.06] pt-6 sm:flex-row">
        <p className="text-label text-ink-muted">
          {meta.totalElements === 0
            ? "No products"
            : `Showing ${meta.page * PAGE_SIZE + 1}–${meta.page * PAGE_SIZE + products.length} of ${meta.totalElements}`}
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setPage((p) => Math.max(0, p - 1))}
            disabled={meta.first || loading}
          >
            Previous
          </Button>
          <span className="text-label text-ink-muted">
            Page {Math.min(meta.page + 1, Math.max(meta.totalPages, 1))} of {Math.max(meta.totalPages, 1)}
          </span>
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
    </div>
  );
};

export default UserProductList;
