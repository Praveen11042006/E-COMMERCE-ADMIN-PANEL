import React, { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Check,
  ImageOff,
  Minus,
  PackageSearch,
  Plus,
  ShoppingBag,
} from "lucide-react";
import { getProduct } from "../utils/api.js";
import { formatINR } from "../design/lib/format.js";
import { useCart } from "../cart/cartContext";
import {
  Badge,
  Button,
  ErrorState,
  Panel,
  SectionHeader,
  Skeleton,
} from "../design/primitives";

/**
 * Customer product details — every field comes from GET /api/products/{id}.
 * Only real Product columns are rendered: name, description, price, category,
 * stockQuantity and imageUrl. No ratings, reviews or specifications exist, so
 * none are shown.
 */
const ProductDetails = () => {
  const { id } = useParams();
  const cart = useCart();

  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [notFound, setNotFound] = useState(false);
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    setNotFound(false);
    try {
      const res = await getProduct(id);
      if (!res?.data || res.data.id === undefined || res.data.id === null) {
        setProduct(null);
        setNotFound(true);
        return;
      }
      setProduct(res.data);
    } catch (err) {
      const status = err?.response?.status;
      const backendMessage = err?.response?.data?.message;
      if (status === 404 || backendMessage === "Product not found") {
        setProduct(null);
        setNotFound(true);
      } else {
        setProduct(null);
        setError(backendMessage || "Failed to load this product. Please try again later.");
      }
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const inCart = product ? cart.hasItem(product.id) : false;
  const quantity = product ? cart.quantityOf(product.id) : 0;
  const stock = Number(product?.stockQuantity) || 0;
  const outOfStock = stock <= 0;

  const handleAdd = () => {
    if (!product) return;
    const result = cart.addItem(product, 1);
    if (result === "added") setMessage(`${product.name} added to your cart.`);
    else if (result === "exists") setMessage("This product is already in your cart.");
    else if (result === "out-of-stock") setMessage("This product is out of stock.");
    else setMessage("This product cannot be added right now.");
  };

  const handleIncrease = () => {
    if (!product) return;
    if (quantity >= stock) {
      setMessage(`Only ${stock} units available.`);
      return;
    }
    cart.increment(product.id, stock);
  };

  const handleDecrease = () => {
    if (!product) return;
    cart.decrement(product.id);
  };

  const backLink = (
    <Link
      to="/user/products"
      className="inline-flex items-center gap-1.5 rounded-field text-label font-medium text-accent-soft transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-soft"
    >
      <ArrowLeft className="h-4 w-4" aria-hidden="true" />
      Back to catalogue
    </Link>
  );

  if (loading) {
    return (
      <div className="space-y-6">
        {backLink}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <Skeleton className="h-80 w-full rounded-panel" />
          <div className="space-y-4">
            <Skeleton className="h-9 w-2/3" />
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-12 w-40" />
          </div>
        </div>
        <p className="sr-only" role="status">
          Loading product
        </p>
      </div>
    );
  }

  if (notFound) {
    return (
      <div className="space-y-6">
        {backLink}
        <ErrorState
          title="Product not found"
          message="This product may have been removed from the catalogue."
          onRetry={load}
          retryLabel="Try again"
        />
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-6">
        {backLink}
        <ErrorState title="Could not load this product" message={error} onRetry={load} />
      </div>
    );
  }

  if (!product) return null;

  return (
    <div className="space-y-6">
      {backLink}

      <SectionHeader
        level={2}
        eyebrow={product.category || "Product"}
        title={product.name}
        description={product.description}
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        {/* ---------------- image ---------------- */}
        <div className="overflow-hidden rounded-panel border border-white/[0.06] bg-surface-1">
          {product.imageUrl ? (
            <img
              src={product.imageUrl}
              alt={product.name}
              className="h-72 w-full object-cover sm:h-96"
              onError={(e) => {
                e.target.style.display = "none";
              }}
            />
          ) : (
            <div className="flex h-72 w-full flex-col items-center justify-center gap-2 bg-surface-inset text-ink-subtle sm:h-96">
              <ImageOff className="h-8 w-8" aria-hidden="true" />
              <span className="text-label">No image available</span>
            </div>
          )}
        </div>

        {/* ---------------- purchase panel ---------------- */}
        <Panel
          headingLevel={3}
          title="Product details"
          description="Live price and stock from the catalogue."
        >
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              {product.category && <Badge tone="info">{product.category}</Badge>}
              <Badge tone={outOfStock ? "danger" : "success"}>
                {outOfStock ? "Out of stock" : `${stock} in stock`}
              </Badge>
            </div>

            <div>
              <p className="text-caption uppercase tracking-wide text-ink-subtle">Price</p>
              <p className="text-display font-semibold text-ink">{formatINR(product.price)}</p>
            </div>

            <p className="text-label text-ink-muted">
              {product.description || "No description available"}
            </p>

            {inCart ? (
              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  <span className="text-label text-ink-muted">Quantity in cart</span>
                  <div
                    role="group"
                    aria-label={`Quantity for ${product.name}`}
                    className="inline-flex items-center gap-1 rounded-field border border-white/10 bg-surface-inset/70 p-1"
                  >
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={handleDecrease}
                      aria-label={`Decrease quantity for ${product.name}`}
                      disabled={quantity <= 1}
                    >
                      <Minus className="h-4 w-4" aria-hidden="true" />
                    </Button>
                    <span
                      aria-hidden="true"
                      className="min-w-8 text-center text-label font-semibold text-ink"
                    >
                      {quantity}
                    </span>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={handleIncrease}
                      aria-label={`Increase quantity for ${product.name}`}
                      disabled={outOfStock || quantity >= stock}
                    >
                      <Plus className="h-4 w-4" aria-hidden="true" />
                    </Button>
                  </div>
                </div>
                {/* One polite sentence replaces the bare-digit live region: the
                    digit above is decorative for AT, so a change is announced
                    once, with context and the stock ceiling. */}
                <p role="status" aria-live="polite" className="sr-only">
                  {quantity >= stock
                    ? `Quantity ${quantity} of ${stock}. Maximum available reached.`
                    : `Quantity ${quantity} of ${stock}.`}
                </p>
                <Link
                  to="/user/place-order"
                  className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-field border border-white/10 bg-surface-3/70 text-body font-medium text-ink transition-colors duration-fast hover:bg-surface-3/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-soft focus-visible:ring-offset-2 focus-visible:ring-offset-surface-1"
                >
                  <ShoppingBag className="h-4 w-4" aria-hidden="true" />
                  View cart &amp; checkout
                </Link>
              </div>
            ) : (
              <Button fullWidth size="lg" onClick={handleAdd} disabled={outOfStock}>
                <ShoppingBag className="h-4 w-4" aria-hidden="true" />
                {outOfStock ? "Out of stock" : "Add to Cart"}
              </Button>
            )}

            {outOfStock && !inCart && (
              <p className="text-label text-state-warning">
                This product cannot be added to the cart while it is out of stock.
              </p>
            )}

            {message && (
              <p role="status" className="flex items-center gap-1.5 text-label text-state-success">
                <Check className="h-4 w-4" aria-hidden="true" />
                {message}
              </p>
            )}

            <div className="border-t border-white/[0.06] pt-4">
              <Link
                to="/user/products"
                className="inline-flex items-center gap-1.5 text-label text-ink-muted transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-soft"
              >
                <PackageSearch className="h-4 w-4" aria-hidden="true" />
                Keep browsing the catalogue
              </Link>
            </div>
          </div>
        </Panel>
      </div>
    </div>
  );
};

export default ProductDetails;
