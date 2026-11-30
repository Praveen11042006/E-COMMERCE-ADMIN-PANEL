import React, { useEffect, useState } from "react";
import {
  fetchAnalyticsSummary, fetchRfmSegments, fetchForecast,
  fetchDemandPrediction, fetchRiskOrders,
} from "../utils/api";
import {
  DollarSign, ShoppingCart, Users, Package, TrendingUp,
  AlertTriangle, Brain, LineChart, RefreshCw, ShieldAlert,
} from "lucide-react";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Panel,
  SectionHeader,
  Skeleton,
  StatusPill,
} from "../design/primitives";
import { formatINR } from "../design/lib/format";
import { cn } from "../design/lib/cn";

const inr = (n) => formatINR(n);

const thClass =
  "whitespace-nowrap px-3 py-2 text-left text-caption font-semibold uppercase tracking-wide text-ink-subtle";

const Insights = () => {
  const [summary, setSummary] = useState(null);
  const [rfm, setRfm] = useState(null);
  const [forecast, setForecast] = useState(null);
  const [demand, setDemand] = useState(null);
  const [risk, setRisk] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = async () => {
    setLoading(true);
    setError("");
    const results = await Promise.allSettled([
      fetchAnalyticsSummary(), fetchRfmSegments(), fetchForecast(7),
      fetchDemandPrediction(), fetchRiskOrders(),
    ]);
    if (results[0].status === "fulfilled") setSummary(results[0].value.data);
    if (results[1].status === "fulfilled") setRfm(results[1].value.data);
    if (results[2].status === "fulfilled") setForecast(results[2].value.data);
    if (results[3].status === "fulfilled") setDemand(results[3].value.data);
    if (results[4].status === "fulfilled") setRisk(results[4].value.data);
    if (results.every((r) => r.status === "rejected")) {
      setError("Failed to load analytics. Please check the backend connection.");
    }
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  if (loading) {
    return (
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-4">
        {[...Array(8)].map((_, i) => (
          <Skeleton key={i} className="h-28 rounded-card" />
        ))}
      </div>
    );
  }

  const kpis = summary ? [
    { label: "Total Revenue", value: inr(summary.totalRevenue), icon: DollarSign, tone: "text-state-success bg-state-success/15" },
    { label: "Total Orders", value: summary.totalOrders, icon: ShoppingCart, tone: "text-accent-soft bg-accent/15" },
    { label: "Customers", value: summary.totalCustomers, icon: Users, tone: "text-state-warning bg-state-warning/15" },
    { label: "Products", value: summary.totalProducts, icon: Package, tone: "text-state-info bg-state-info/15" },
    { label: "Avg Order Value", value: inr(summary.averageOrderValue), icon: TrendingUp, tone: "text-accent-secondary bg-accent-secondary/15" },
    { label: "Completed", value: summary.completedOrders, icon: Package, tone: "text-state-success bg-state-success/15" },
    { label: "Cancelled", value: summary.cancelledOrders, icon: AlertTriangle, tone: "text-state-danger bg-state-danger/15" },
  ] : [];

  return (
    <div className="space-y-6">
      <SectionHeader
        level={1}
        eyebrow="Intelligence"
        title="Business Insights & ML"
        description="All metrics are computed from live database records — no simulated numbers."
        actions={
          <Button variant="secondary" size="sm" onClick={load}>
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Refresh
          </Button>
        }
      />

      {error && (
        <ErrorState
          title="Could not load insights"
          message={error}
          onRetry={load}
          compact
        />
      )}

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-7">
        {kpis.map((k) => {
          const Icon = k.icon;
          return (
            <Card key={k.label} padding="sm">
              <span
                aria-hidden="true"
                className={cn(
                  "mb-3 inline-flex h-8 w-8 items-center justify-center rounded-field",
                  k.tone
                )}
              >
                <Icon className="h-4 w-4" />
              </span>
              <div className="truncate text-h3 font-semibold text-ink">{k.value}</div>
              <div className="text-caption text-ink-subtle">{k.label}</div>
            </Card>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Panel
          title={
            <span className="flex items-center gap-2">
              <LineChart className="h-5 w-5 text-accent-soft" aria-hidden="true" />
              Sales Forecast (Linear Regression)
            </span>
          }
        >
          {forecast?.status === "OK" ? (
            <>
              <div className="mb-4 grid grid-cols-3 gap-3">
                {[
                  { label: "MAE", value: forecast.metrics.mae },
                  { label: "RMSE", value: forecast.metrics.rmse },
                  { label: "MAPE", value: forecast.metrics.mape === "N/A" ? "N/A" : `${forecast.metrics.mape}%` },
                ].map((metric) => (
                  <div
                    key={metric.label}
                    className="rounded-field border border-white/[0.06] bg-surface-inset/60 p-3"
                  >
                    <div className="text-caption text-ink-subtle">{metric.label}</div>
                    <div className="font-semibold text-ink">{metric.value}</div>
                  </div>
                ))}
              </div>
              <div className="mb-2 text-caption text-ink-muted">
                Trained on {forecast.metrics.trainSize} days, tested on {forecast.metrics.testSize} days.
                Daily trend: {inr(forecast.trendPerDay)}/day.
              </div>
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-label">
                  <thead>
                    <tr className="border-b border-white/[0.06]">
                      <th scope="col" className={thClass}>Date</th>
                      <th scope="col" className={cn(thClass, "text-right")}>Predicted Revenue</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.05]">
                    {forecast.forecast.map((f) => (
                      <tr key={f.date} className="hover:bg-white/[0.03]">
                        <td className="px-3 py-1.5 text-ink-muted">{f.date}</td>
                        <td className="px-3 py-1.5 text-right font-medium text-ink">
                          {inr(f.predictedRevenue)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          ) : (
            <p className="text-label text-ink-muted">
              {forecast?.message || "Insufficient historical data for forecasting."}
            </p>
          )}
        </Panel>

        <Panel
          title={
            <span className="flex items-center gap-2">
              <Users className="h-5 w-5 text-accent-soft" aria-hidden="true" />
              RFM Customer Segments
            </span>
          }
        >
          {rfm && rfm.segments?.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-label">
                <thead>
                  <tr className="border-b border-white/[0.06]">
                    <th scope="col" className={thClass}>Segment</th>
                    <th scope="col" className={cn(thClass, "text-right")}>Customers</th>
                    <th scope="col" className={cn(thClass, "text-right")}>Revenue</th>
                    <th scope="col" className={cn(thClass, "text-right")}>Avg Spend</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.05]">
                  {rfm.segments.map((s) => (
                    <tr key={s.segment} className="hover:bg-white/[0.03]">
                      <td className="px-3 py-1.5 font-medium text-ink">{s.segment}</td>
                      <td className="px-3 py-1.5 text-right text-ink-muted">{s.customerCount}</td>
                      <td className="px-3 py-1.5 text-right text-ink-muted">
                        {inr(s.revenueContribution)}
                      </td>
                      <td className="px-3 py-1.5 text-right text-ink-muted">{inr(s.avgSpend)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-label text-ink-muted">No customer order history to segment yet.</p>
          )}
        </Panel>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Panel
          title={
            <span className="flex items-center gap-2">
              <Package className="h-5 w-5 text-state-warning" aria-hidden="true" />
              Inventory Demand Prediction
            </span>
          }
        >
          {demand?.products?.length > 0 ? (
            <div className="max-h-80 overflow-y-auto overflow-x-auto">
              <table className="w-full border-collapse text-label">
                <thead>
                  <tr className="border-b border-white/[0.06]">
                    <th scope="col" className={thClass}>Product</th>
                    <th scope="col" className={cn(thClass, "text-right")}>Stock</th>
                    <th scope="col" className={cn(thClass, "text-right")}>Avg/Day</th>
                    <th scope="col" className={cn(thClass, "text-right")}>Reorder At</th>
                    <th scope="col" className={thClass}>Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.05]">
                  {demand.products.map((p) => (
                    <tr key={p.productId} className="hover:bg-white/[0.03]">
                      <td className="px-3 py-1.5 text-ink">{p.name}</td>
                      <td className="px-3 py-1.5 text-right text-ink-muted">{p.currentStock}</td>
                      <td className="px-3 py-1.5 text-right text-ink-muted">{p.avgDailyDemand}</td>
                      <td className="px-3 py-1.5 text-right text-ink-muted">{p.reorderThreshold}</td>
                      <td className="px-3 py-1.5">
                        <StatusPill kind="stock" status={p.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-label text-ink-muted">No products to analyse.</p>
          )}
        </Panel>

        <Panel
          title={
            <span className="flex items-center gap-2">
              <ShieldAlert className="h-5 w-5 text-state-danger" aria-hidden="true" />
              Order Risk Review
            </span>
          }
        >
          {risk ? (
            <>
              <div className="mb-4 flex flex-wrap gap-2">
                <Badge tone="success" size="md">Normal: {risk.normalOrders}</Badge>
                <Badge tone="danger" size="md">Review: {risk.reviewRequired}</Badge>
              </div>
              {risk.flaggedOrders?.length > 0 ? (
                <div className="max-h-72 space-y-3 overflow-y-auto">
                  {risk.flaggedOrders.map((o) => (
                    <div
                      key={o.orderId}
                      className="rounded-field border border-state-danger/25 bg-state-danger/[0.06] p-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-ink">Order #{o.orderId}</span>
                        <StatusPill kind="risk" status={o.riskLevel} />
                      </div>
                      <div className="text-label text-ink-muted">
                        {o.customer} · {inr(o.totalAmount)}
                      </div>
                      <ul className="mt-1 list-inside list-disc text-caption text-state-danger">
                        {o.reasons.map((r, i) => <li key={i}>{r}</li>)}
                      </ul>
                    </div>
                  ))}
                </div>
              ) : (
                <EmptyState icon={ShieldAlert} title="No orders require review." compact />
              )}
              <p className="mt-3 text-caption text-ink-subtle">
                This is a review-triage signal, not a fraud determination.
              </p>
            </>
          ) : (
            <p className="text-label text-ink-muted">No order data to analyse.</p>
          )}
        </Panel>
      </div>
    </div>
  );
};

export default Insights;
