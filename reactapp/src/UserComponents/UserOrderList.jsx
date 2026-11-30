import React, { useCallback, useEffect, useState } from "react";
import { PackageOpen } from "lucide-react";
import { fetchMyOrdersPaged } from "../utils/api.js";
import UserOrderItem from "./UserOrderItem";
import {
  Button,
  EmptyState,
  ErrorState,
  SectionHeader,
  Skeleton,
} from "../design/primitives";

const PAGE_SIZE = 10;

const UserOrderList = () => {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  // Phase 10C: server-side pagination state.
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [totalElements, setTotalElements] = useState(0);

  const loadOrders = useCallback(async (page) => {
    setLoading(true);
    try {
      const res = await fetchMyOrdersPaged({ page: page - 1, size: PAGE_SIZE });
      const data = res.data || {};
      const content = Array.isArray(data.content) ? data.content : [];
      // The paged endpoint returns flattened items (productName); the item
      // component renders the nested shape, so it is rebuilt here.
      setOrders(content.map((o) => ({
        ...o,
        orderItems: Array.isArray(o.items)
          ? o.items.map((item, index) => ({
              ...item,
              id: item.id ?? index,
              quantity: item.quantity || 0,
              priceAtPurchase: parseFloat(item.priceAtPurchase) || 0,
              product: { name: item.productName || "Product" },
            }))
          : [],
      })));
      setTotalPages(data.totalPages ?? 0);
      setTotalElements(data.totalElements ?? 0);
      setError(null);
    } catch (err) {
      setError("Failed to load orders.");
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOrders(currentPage);
  }, [loadOrders, currentPage]);

  // UserOrderItem already performed the cancel API call — only refresh local state
  // here. (Previously this handler called cancelMyOrder AGAIN, producing a
  // guaranteed "already cancelled" error alert right after a successful cancel.)
  const handleCancelSuccess = (id) => {
    setOrders(prev => prev.map(o => o.id === id ? { ...o, status: "CANCELLED" } : o));
  };

  if (loading && orders.length === 0) {
    return (
      <div className="space-y-5">
        <Skeleton className="h-8 w-48" />
        <div className="space-y-3">
          {[...Array(3)].map((_, i) => (
            <Skeleton key={i} className="h-28 w-full rounded-card" />
          ))}
        </div>
        <p className="sr-only" role="status">
          Loading orders
        </p>
      </div>
    );
  }

  if (error) {
    return <ErrorState title="Could not load your orders" message={error} />;
  }

  return (
    <div className="space-y-6">
      <SectionHeader
        level={2}
        eyebrow="History"
        title="My Orders"
        description="Every order you have placed, with its stored status and payment record."
      />

      {orders.length === 0 ? (
        <EmptyState
          icon={PackageOpen}
          title="You have no orders yet."
          description="Place an order from the storefront and it will appear here with its payment state."
        />
      ) : (
        <>
          <ul className="space-y-3">
            {orders.map(order => (
              <UserOrderItem key={order.id} order={order} onCancel={handleCancelSuccess} />
            ))}
          </ul>

          {/* Phase 10C: server-side pagination controls */}
          <div className="flex flex-col items-center justify-between gap-4 border-t border-white/[0.06] pt-5 sm:flex-row">
            <p className="text-label text-ink-muted">
              Page {currentPage} of {Math.max(totalPages, 1)} ({totalElements} orders)
            </p>
            <div className="flex gap-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setCurrentPage((p) => Math.max(p - 1, 1))}
                disabled={currentPage === 1 || loading}
              >
                Previous
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setCurrentPage((p) => Math.min(p + 1, Math.max(totalPages, 1)))}
                disabled={currentPage >= totalPages || loading}
              >
                Next
              </Button>
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default UserOrderList;
