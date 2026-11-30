import { useState, useMemo, useEffect, useCallback, useRef } from 'react';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, AreaChart, Area
} from 'recharts';
import {
  DollarSign, Package, ShoppingCart, Users, RefreshCw, AlertCircle,
  Calendar, TrendingUp, Activity, GitBranch
} from 'lucide-react';
import { fetchCategorySales, fetchInventory, fetchOrderMetrics, fetchTimeSeries } from '../utils/api';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Panel,
  SectionHeader,
  Spinner,
  StatusPill,
} from '../design/primitives';
import { formatINR } from '../design/lib/format';
import { cn } from '../design/lib/cn';

const CHART_COLORS = ['#4f46e5', '#34d399', '#f87171', '#fbbf24', '#818cf8', '#22d3ee', '#ec4899', '#60a5fa'];

// Recharts text and grid colours, tuned for the dark canvas.
const AXIS_TICK = { fill: '#93a1b5', fontSize: 12 };
const TOOLTIP_STYLE = {
  backgroundColor: '#111827',
  border: '1px solid rgba(255,255,255,0.1)',
  borderRadius: '12px',
  color: '#e8ecf4',
};
const GRID_STROKE = 'rgba(255,255,255,0.06)';

// Helper function to calculate days between dates
const getDaysBetweenDates = (dateFilter) => {
  switch (dateFilter) {
    case 'today': return 1;
    case 'week': return 7;
    case 'month': return 30;
    case '3months': return 90;
    case 'year': return 365;
    default: return 0;
  }
};

// Helper function to get activity color for heatmap (dark-canvas ramp).
const getActivityColor = (level) => {
  const colors = ['rgba(255,255,255,0.05)', '#1e3a5f', '#1d6f5a', '#15803d', '#22c55e'];
  return colors[Math.min(level, 4)] || colors[0];
};

// Date window of the active dashboard filter (null = no window / whole history).
const getFilterDateRange = (dateFilter, customDateRange) => {
  if (dateFilter === 'all') return null;

  const now = new Date();
  let startDate, endDate;

  switch (dateFilter) {
    case 'today':
      startDate = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
      endDate = new Date();
      break;
    case 'week':
      startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      endDate = new Date();
      break;
    case 'month':
      startDate = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
      endDate = new Date();
      break;
    case '3months':
      startDate = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 3, 1));
      endDate = new Date();
      break;
    case 'year':
      startDate = new Date(Date.UTC(now.getUTCFullYear(), 0, 1));
      endDate = new Date();
      break;
    case 'custom':
      if (customDateRange.start && customDateRange.end) {
        startDate = new Date(customDateRange.start);
        endDate = new Date(customDateRange.end);
      } else {
        return null;
      }
      break;
    default:
      return null;
  }

  return { startDate, endDate };
};

export default function EnhancedAnalyticsDashboard() {
  // Phase 13D: no product catalogue is downloaded — the inventory widget and the
  // category chart use pre-aggregated endpoints instead.
  const [categorySales, setCategorySales] = useState([]);
  const [inventory, setInventory] = useState({ totalProducts: 0, lowStockProducts: [] });
  const [metrics, setMetrics] = useState(null);
  const [timeSeries, setTimeSeries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [dateFilter, setDateFilter] = useState('all');
  const [customDateRange, setCustomDateRange] = useState({
    start: '',
    end: ''
  });

  const dashboardRequestRef = useRef(0);

  const loadInventory = useCallback(async () => {
    try {
      const res = await fetchInventory();
      const data = res.data || res || {};
      setInventory({
        totalProducts: data.totalProducts || 0,
        lowStockProducts: Array.isArray(data.lowStockProducts) ? data.lowStockProducts : []
      });
    } catch (err) {
      console.error('Inventory error:', err);
    }
  }, []);

  // Phase 13E: the dashboard no longer downloads the order table. KPIs, tables and
  // status counts arrive aggregated; only (date, amount, email) comes back for the
  // two time-series charts. Stale responses from older filters are discarded.
  const loadDashboard = useCallback(async () => {
    const requestId = ++dashboardRequestRef.current;
    const range = getFilterDateRange(dateFilter, customDateRange);
    const windowParams = range
      ? { from: range.startDate.getTime(), to: range.endDate.getTime() }
      : {};
    const days = getDaysBetweenDates(dateFilter);
    try {
      const [metricsRes, seriesRes] = await Promise.all([
        fetchOrderMetrics(days > 0 ? { ...windowParams, days } : windowParams),
        fetchTimeSeries(windowParams)
      ]);
      if (requestId !== dashboardRequestRef.current) return;
      setMetrics(metricsRes.data || null);
      setTimeSeries(Array.isArray(seriesRes.data) ? seriesRes.data : []);
      setError(null);
    } catch (err) {
      if (requestId !== dashboardRequestRef.current) return;
      setError('Failed to load data from database');
      console.error('Database error:', err);
    } finally {
      if (requestId === dashboardRequestRef.current) setLoading(false);
    }
  }, [dateFilter, customDateRange]);

  const categoryRequestRef = useRef(0);
  const loadCategorySales = useCallback(async () => {
    // Ignore a response that arrives after a newer filter request was issued.
    const requestId = ++categoryRequestRef.current;
    const range = getFilterDateRange(dateFilter, customDateRange);
    try {
      const res = await fetchCategorySales(range
        ? { from: range.startDate.getTime(), to: range.endDate.getTime() }
        : {});
      if (requestId !== categoryRequestRef.current) return;
      setCategorySales(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      if (requestId !== categoryRequestRef.current) return;
      console.error('Category sales error:', err);
      setCategorySales([]);
    }
  }, [dateFilter, customDateRange]);

  const refreshAll = useCallback(() => {
    loadDashboard();
    loadInventory();
    loadCategorySales();
  }, [loadDashboard, loadInventory, loadCategorySales]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  useEffect(() => {
    loadInventory();
  }, [loadInventory]);

  useEffect(() => {
    loadCategorySales();
  }, [loadCategorySales]);

  // Real-time polling for 'today' filter
  useEffect(() => {
    if (dateFilter === 'today') {
      const interval = setInterval(refreshAll, 30000); // Refresh every 30 seconds
      return () => clearInterval(interval);
    }
    return undefined;
  }, [dateFilter, refreshAll]);

  // Activity heatmap data
  const activityData = useMemo(() => {
    const today = new Date();
    const oneYearAgo = new Date(Date.UTC(today.getUTCFullYear() - 1, today.getUTCMonth(), today.getUTCDate()));
    const activityMap = new Map();

    for (let d = new Date(oneYearAgo); d <= today; d.setDate(d.getDate() + 1)) {
      const dateKey = d.toISOString().split('T')[0];
      activityMap.set(dateKey, {
        date: dateKey,
        orders: 0,
        revenue: 0,
        customers: new Set(),
        level: 0,
        dayName: d.toLocaleDateString('en-US', { weekday: 'short' }),
        formattedDate: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
      });
    }

    timeSeries.forEach(order => {
      const orderDate = new Date(order.orderDate || order.created_at || order.date || order.createdAt);
      const dateKey = orderDate.toISOString().split('T')[0];

      if (activityMap.has(dateKey)) {
        const dayData = activityMap.get(dateKey);
        dayData.orders += 1;
        dayData.revenue += order.totalAmount || order.total || order.amount || 0;
        dayData.customers.add(order.customerEmail || order.customer_email || order.email);
      }
    });

    const orderCounts = Array.from(activityMap.values()).map(d => d.orders);
    const maxOrders = Math.max(...orderCounts);

    console.log('Max orders in a day:', maxOrders);
    console.log('Sample order counts:', orderCounts.slice(0, 10));

    activityMap.forEach(dayData => {
      dayData.customers = dayData.customers.size;

      if (maxOrders > 0) {
        if (dayData.orders === 0) {
          dayData.level = 0;
        } else if (dayData.orders === 1) {
          dayData.level = 1;
        } else if (dayData.orders <= 3) {
          dayData.level = 2;
        } else if (dayData.orders <= 5) {
          dayData.level = 3;
        } else {
          dayData.level = 4;
        }
      }

      if (dayData.orders > 0) {
        console.log(`Date: ${dayData.date}, Orders: ${dayData.orders}, Level: ${dayData.level}`);
      }
    });

    return Array.from(activityMap.values()).sort((a, b) => new Date(a.date) - new Date(b.date));
  }, [timeSeries]);

  // Revenue trend data based on date filter
  const revenueData = useMemo(() => {
    if (!timeSeries || timeSeries.length === 0) return [];

    const now = new Date();
    let startDate, endDate, isHourly = false;

    switch (dateFilter) {
      case 'today':
        startDate = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
        endDate = new Date();
        isHourly = true;
        break;
      case 'week':
        startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
        endDate = new Date();
        break;
      case 'month':
        startDate = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
        endDate = new Date();
        break;
      case '3months':
        startDate = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 3, 1));
        endDate = new Date();
        break;
      case 'year':
        startDate = new Date(Date.UTC(now.getUTCFullYear(), 0, 1));
        endDate = new Date();
        break;
      case 'custom':
        if (customDateRange.start && customDateRange.end) {
          startDate = new Date(customDateRange.start);
          endDate = new Date(customDateRange.end);
        } else {
          startDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
          endDate = new Date();
        }
        break;
      case 'all':
        startDate = new Date(Math.min(...timeSeries.map(o =>
          new Date(o.orderDate || o.created_at || o.date || o.createdAt).getTime())));
        endDate = new Date();
        break;
      default:
        startDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
        endDate = new Date();
    }

    const dataMap = new Map();

    if (isHourly) {
      // Hourly data for 'today'
      for (let h = 0; h < 24; h++) {
        const hourKey = `${h}:00`;
        dataMap.set(hourKey, {
          time: hourKey,
          revenue: 0,
          orders: 0
        });
      }

      timeSeries.forEach(order => {
        const orderDate = new Date(order.orderDate || order.created_at || order.date || order.createdAt);
        const hour = orderDate.getUTCHours();
        const hourKey = `${hour}:00`;

        if (dataMap.has(hourKey)) {
          const hourData = dataMap.get(hourKey);
          hourData.revenue += order.totalAmount || order.total || order.amount || 0;
          hourData.orders += 1;
        }
      });

      return Array.from(dataMap.values());
    } else {
      // Daily data for other filters
      for (let d = new Date(startDate); d <= endDate; d.setDate(d.getDate() + 1)) {
        const dateKey = d.toISOString().split('T')[0];
        dataMap.set(dateKey, {
          date: dateKey,
          revenue: 0,
          orders: 0,
          formattedDate: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
        });
      }

      timeSeries.forEach(order => {
        const orderDate = new Date(order.orderDate || order.created_at || order.date || order.createdAt);
        const dateKey = orderDate.toISOString().split('T')[0];

        if (dataMap.has(dateKey)) {
          const dayData = dataMap.get(dateKey);
          dayData.revenue += order.totalAmount || order.total || order.amount || 0;
          dayData.orders += 1;
        }
      });

      return Array.from(dataMap.values())
        .sort((a, b) => new Date(a.date) - new Date(b.date));
    }
  }, [timeSeries, dateFilter, customDateRange]);

  // Phase 13E: every number below is pre-aggregated by the database.
  const stats = useMemo(() => {
    const m = metrics || {};
    const totalRevenue = m.revenue || 0;
    const totalOrders = m.orders || 0;
    const totalCustomers = m.customers || 0;
    const avgOrderValue = m.averageOrderValue || 0;
    const growthRate = m.growthRate || 0;

    const topProducts = (m.topProducts || []).map((product) => ({ ...product }));
    const topCustomers = (m.topCustomers || []).map((customer) => ({ ...customer }));

    const statusData = (m.statusDistribution || []).map((row, index) => {
      const status = row.status || 'Unknown';
      return {
        name: status.charAt(0).toUpperCase() + status.slice(1).toLowerCase(),
        value: row.count || 0,
        fill: CHART_COLORS[index % CHART_COLORS.length]
      };
    });

    const recentOrders = (m.recentOrders || []).map((order) => ({
      ...order,
      formattedDate: order.orderDate ? new Date(order.orderDate).toLocaleDateString() : '—',
      itemCount: order.itemCount || 0
    }));

    // Category revenue is already aggregated; the chart only sorts and colours.
    const categoryData = [...categorySales]
      .sort((a, b) => (Number(b.revenue) || 0) - (Number(a.revenue) || 0))
      .map((row, index) => ({
        name: row.category || 'Uncategorized',
        value: Number(row.revenue) || 0,
        fill: CHART_COLORS[index % CHART_COLORS.length]
      }));

    const peakDay = activityData.reduce((peak, day) =>
      day.orders > (peak?.orders || 0) ? day : peak, null);

    return {
      totalRevenue,
      totalOrders,
      totalProducts: inventory.totalProducts || 0,
      totalCustomers,
      avgOrderValue,
      growthRate,
      topProducts,
      topCustomers,
      categoryData,
      statusData,
      recentOrders,
      lowStockProducts: inventory.lowStockProducts || [],
      peakDay,
      totalActivity: activityData.reduce((sum, day) => sum + day.orders, 0),
      conversionMetrics: {
        repeatCustomers: m.repeatCustomers || 0,
        avgOrdersPerCustomer: m.avgOrdersPerCustomer || 0,
        customerLifetimeValue: m.customerLifetimeValue || 0
      }
    };
  }, [metrics, categorySales, inventory, activityData]);

  const thClass =
    'whitespace-nowrap px-3 py-3 text-left text-caption font-semibold uppercase tracking-wide text-ink-subtle';

  if (loading) {
    return (
      <div className="flex min-h-[24rem] items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <Spinner size="lg" label="" />
          <h2 className="text-h3 font-semibold text-ink">Loading Analytics</h2>
          <p className="text-label text-ink-muted">Fetching data from your database...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <ErrorState
        title="Error Loading Data"
        message={error}
        onRetry={refreshAll}
        retryLabel="Try Again"
        className="mx-auto mt-10 max-w-xl"
      />
    );
  }

  return (
    <div className="space-y-6">
      {/* Header with filters */}
      <SectionHeader
        level={1}
        eyebrow="Intelligence"
        title="Analytics Dashboard"
        description="Real-time insights from your business data."
        actions={
          <>
            <label className="flex items-center gap-2 rounded-field border border-white/10 bg-surface-2 px-3 py-2">
              <Calendar className="h-4 w-4 text-ink-subtle" aria-hidden="true" />
              <span className="sr-only">Date range</span>
              <select
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value)}
                className="rounded-field bg-transparent text-label text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-soft focus-visible:ring-offset-2 focus-visible:ring-offset-surface-2"
              >
                <option value="all" className="text-ink">All Time</option>
                <option value="today" className="text-ink">Today</option>
                <option value="week" className="text-ink">This Week</option>
                <option value="month" className="text-ink">This Month</option>
                <option value="3months" className="text-ink">Last 3 Months</option>
                <option value="year" className="text-ink">This Year</option>
                <option value="custom" className="text-ink">Custom Range</option>
              </select>
            </label>

            {dateFilter === 'custom' && (
              <div className="flex flex-wrap items-center gap-2 rounded-field border border-white/10 bg-surface-2 px-3 py-2">
                <input
                  type="date"
                  aria-label="Start date"
                  value={customDateRange.start}
                  onChange={(e) => setCustomDateRange(prev => ({ ...prev, start: e.target.value }))}
                  className="rounded-field border border-white/10 bg-surface-inset/80 px-2 py-1 text-label text-ink focus:border-accent-soft focus:outline-none"
                />
                <span className="text-caption text-ink-subtle">to</span>
                <input
                  type="date"
                  aria-label="End date"
                  value={customDateRange.end}
                  onChange={(e) => setCustomDateRange(prev => ({ ...prev, end: e.target.value }))}
                  className="rounded-field border border-white/10 bg-surface-inset/80 px-2 py-1 text-label text-ink focus:border-accent-soft focus:outline-none"
                />
              </div>
            )}

            <Button variant="secondary" size="sm" onClick={refreshAll}>
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Refresh Data
            </Button>
          </>
        }
      />

      {/* Stats Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        {[
          { title: 'Total Revenue', value: formatINR(stats.totalRevenue), icon: DollarSign, tone: 'text-state-success bg-state-success/15', growth: stats.growthRate },
          { title: 'Total Orders', value: stats.totalOrders.toLocaleString(), icon: ShoppingCart, tone: 'text-accent-soft bg-accent/15' },
          { title: 'Products', value: stats.totalProducts.toString(), icon: Package, tone: 'text-state-info bg-state-info/15' },
          { title: 'Customers', value: stats.totalCustomers.toString(), icon: Users, tone: 'text-state-warning bg-state-warning/15' },
          { title: 'Avg Order', value: formatINR(stats.avgOrderValue), icon: DollarSign, tone: 'text-accent-soft bg-accent/15' },
          { title: 'Activity', value: stats.totalActivity.toString(), icon: Activity, tone: 'text-accent-secondary bg-accent-secondary/15' }
        ].map((stat, index) => (
          <Card key={index} padding="md" data-kpi className="hover:shadow-lift">
            <div className="mb-3 flex items-center justify-between gap-2">
              <span
                aria-hidden="true"
                className={cn('grid h-10 w-10 place-items-center rounded-field', stat.tone)}
              >
                <stat.icon className="h-5 w-5" />
              </span>
              {/* Guarded with a boolean: a numeric 0 in `a && b` would render "0". */}
              {Boolean(stat.growth) && (
                <Badge tone={stat.growth > 0 ? 'success' : 'danger'}>
                  <TrendingUp className="h-3 w-3" aria-hidden="true" />
                  {stat.growth > 0 ? '+' : ''}{stat.growth.toFixed(1)}%
                </Badge>
              )}
            </div>
            <p className="mb-1 text-caption text-ink-subtle">{stat.title}</p>
            <p className="truncate text-h2 font-semibold text-ink">{stat.value}</p>
            {dateFilter === 'today' && stat.title === 'Total Orders' && (
              <p className="mt-1 text-caption text-accent-soft">Real-time updates</p>
            )}
          </Card>
        ))}
      </div>

      {/* Activity Heatmap */}
      <Panel
        title={
          <span className="flex items-center gap-2">
            <GitBranch className="h-5 w-5 text-state-success" aria-hidden="true" />
            Order Activity Heatmap
          </span>
        }
        actions={
          <div className="flex items-center gap-2 text-caption text-ink-subtle">
            <span>Less</span>
            <div className="flex gap-1">
              {[0, 1, 2, 3, 4].map(level => (
                <div
                  key={level}
                  aria-hidden="true"
                  className="h-3 w-3 rounded-sm border border-white/10"
                  style={{ backgroundColor: getActivityColor(level) }}
                />
              ))}
            </div>
            <span>More</span>
          </div>
        }
      >
        {activityData.length > 0 ? (
          <>
            <div className="overflow-x-auto">
              <div
                className="grid gap-1"
                style={{ gridTemplateColumns: 'repeat(53, minmax(12px, 1fr))', minWidth: '800px' }}
              >
                {activityData.map((day, index) => (
                  <div
                    key={index}
                    className={cn(
                      'group relative aspect-square cursor-pointer rounded-sm border transition-all',
                      day.date === new Date().toISOString().split('T')[0]
                        ? 'border-2 border-accent-soft'
                        : 'border-white/10 hover:border-white/30'
                    )}
                    style={{ backgroundColor: getActivityColor(day.level) }}
                    title={`${day.formattedDate}: ${day.orders} orders, ${formatINR(day.revenue)} revenue`}
                  >
                    <div className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-2 -translate-x-1/2 whitespace-nowrap rounded-field border border-white/10 bg-surface-3 px-2 py-1 text-caption text-ink opacity-0 shadow-lift transition-opacity group-hover:opacity-100">
                      {day.formattedDate}<br />
                      {day.orders} orders, {formatINR(day.revenue)}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-4">
              {[
                { label: 'Active Days', value: `${activityData.filter(d => d.orders > 0).length}/365` },
                { label: 'Peak Day', value: `${stats.peakDay?.orders || 0} orders` },
                { label: 'Avg Daily', value: `${(stats.totalActivity / 365).toFixed(1)} orders` },
                { label: 'Last 7 Days', value: `${activityData.slice(-7).filter(d => d.orders > 0).length} active` }
              ].map((metric, index) => (
                <div
                  key={index}
                  className="rounded-field border border-white/[0.06] bg-surface-inset/60 p-4 text-center"
                >
                  <p className="text-caption text-ink-subtle">{metric.label}</p>
                  <p className="text-body font-semibold text-ink">{metric.value}</p>
                </div>
              ))}
            </div>
          </>
        ) : (
          <EmptyState icon={GitBranch} title="No activity data available" compact />
        )}
      </Panel>

      {/* Charts Section */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <Panel
          title={
            <span className="flex items-center gap-2">
              <TrendingUp className="h-5 w-5 text-accent-soft" aria-hidden="true" />
              Revenue Trend {dateFilter === 'today'
                ? '(Today)'
                : `(${dateFilter === 'custom' ? 'Custom Range' : dateFilter.charAt(0).toUpperCase() + dateFilter.slice(1)})`}
            </span>
          }
        >
          {revenueData.length > 0 ? (
            <ResponsiveContainer width="100%" height={350}>
              <AreaChart data={revenueData}>
                <XAxis
                  dataKey={dateFilter === 'today' ? 'time' : 'formattedDate'}
                  tick={AXIS_TICK}
                  axisLine={false}
                  tickLine={false}
                  interval={dateFilter === 'today' ? 1 : 'preserveStartEnd'}
                />
                <YAxis
                  tickFormatter={(value) => formatINR(value)}
                  tick={AXIS_TICK}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  formatter={(value, name) => [formatINR(value), name === 'revenue' ? 'Revenue' : 'Orders']}
                  labelFormatter={(label) => dateFilter === 'today' ? `Hour: ${label}` : `Date: ${label}`}
                  contentStyle={TOOLTIP_STYLE}
                  labelStyle={{ color: '#93a1b5' }}
                  cursor={{ stroke: GRID_STROKE }}
                />
                <defs>
                  <linearGradient id="colorRevenue" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#4f46e5" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#4f46e5" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <Area
                  type="monotone"
                  dataKey="revenue"
                  stroke="#818cf8"
                  fill="url(#colorRevenue)"
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <EmptyState icon={TrendingUp} title="No revenue data available" compact />
          )}
        </Panel>

        <Panel
          title={
            <span className="flex items-center gap-2">
              <Package className="h-5 w-5 text-accent-secondary" aria-hidden="true" />
              Sales by Category
            </span>
          }
        >
          {stats.categoryData.length > 0 ? (
            <ResponsiveContainer width="100%" height={350}>
              <PieChart>
                <Pie
                  data={stats.categoryData}
                  cx="50%"
                  cy="50%"
                  outerRadius={120}
                  dataKey="value"
                  label={({ name, percent }) => `${name} (${(percent * 100).toFixed(0)}%)`}
                  labelLine={false}
                  stroke="#0b1020"
                >
                  {stats.categoryData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.fill} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(value) => [formatINR(value), 'Revenue']}
                  contentStyle={TOOLTIP_STYLE}
                />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <EmptyState icon={Package} title="No category data available" compact />
          )}
        </Panel>
      </div>

      {/* Data Tables */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <Panel title="Top Products" padded={false} bodyClassName="p-0">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse">
              <thead>
                <tr className="border-b border-white/[0.06] bg-surface-inset/60">
                  <th scope="col" className={thClass}>Product</th>
                  <th scope="col" className={thClass}>Category</th>
                  <th scope="col" className={cn(thClass, 'text-center')}>Sold</th>
                  <th scope="col" className={cn(thClass, 'text-right')}>Revenue</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05]">
                {stats.topProducts.map((product) => (
                  <tr key={product.id} className="transition-colors hover:bg-white/[0.03]">
                    <td className="px-3 py-3 font-medium text-ink">{product.name}</td>
                    <td className="px-3 py-3">
                      <Badge tone="accent">{product.category}</Badge>
                    </td>
                    <td className="px-3 py-3 text-center font-semibold text-ink-muted">
                      {product.quantity}
                    </td>
                    <td className="px-3 py-3 text-right font-semibold text-state-success">
                      {formatINR(product.revenue)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {stats.topProducts.length === 0 && (
            <EmptyState icon={Package} title="No product data available" compact />
          )}
        </Panel>

        <Panel title="Top Customers" padded={false} bodyClassName="p-0">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse">
              <thead>
                <tr className="border-b border-white/[0.06] bg-surface-inset/60">
                  <th scope="col" className={thClass}>Customer</th>
                  <th scope="col" className={cn(thClass, 'text-center')}>Orders</th>
                  <th scope="col" className={cn(thClass, 'text-right')}>Total Spent</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05]">
                {stats.topCustomers.map((customer) => (
                  <tr key={customer.email} className="transition-colors hover:bg-white/[0.03]">
                    <td className="px-3 py-3">
                      <div className="font-medium text-ink">{customer.name}</div>
                      <div className="text-caption text-ink-subtle">{customer.email}</div>
                    </td>
                    <td className="px-3 py-3 text-center">
                      <Badge tone="accent" size="md">{customer.totalOrders}</Badge>
                    </td>
                    <td className="px-3 py-3 text-right font-semibold text-state-success">
                      {formatINR(customer.totalSpent)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {stats.topCustomers.length === 0 && (
            <EmptyState icon={Users} title="No customer data available" compact />
          )}
        </Panel>
      </div>

      {/* Bottom Section */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Panel title="Recent Orders">
          <div className="space-y-3">
            {stats.recentOrders.map((order) => (
              <div
                key={order.id}
                className="flex items-center justify-between gap-3 rounded-field border border-white/[0.06] bg-surface-inset/50 p-3"
              >
                <div className="min-w-0">
                  <div className="font-semibold text-ink">#{String(order.id).slice(-8)}</div>
                  <div className="truncate text-label text-ink-muted">
                    {order.customerName || order.customer_name || 'Unknown'}
                  </div>
                  <div className="text-caption text-ink-subtle">{order.formattedDate}</div>
                </div>
                <div className="shrink-0 text-right">
                  <div className="text-body font-semibold text-state-success">
                    {formatINR(order.totalAmount || order.total || order.amount || 0)}
                  </div>
                  <div className="mt-1">
                    <StatusPill status={(order.status || 'Unknown').toUpperCase()} />
                  </div>
                </div>
              </div>
            ))}
            {stats.recentOrders.length === 0 && (
              <EmptyState icon={ShoppingCart} title="No recent orders" compact />
            )}
          </div>
        </Panel>

        <Panel title="Low Stock Alert">
          <div className="space-y-3">
            {stats.lowStockProducts.map((product) => {
              const stock = product.stockQuantity || product.stock || product.quantity || 0;
              const price = product.price || 0;
              return (
                <div
                  key={product.id}
                  className="flex items-center justify-between gap-3 rounded-field border border-state-danger/25 bg-state-danger/[0.06] p-3"
                >
                  <div className="min-w-0">
                    <div className="truncate font-semibold text-ink">
                      {product.name || product.title || 'Unknown Product'}
                    </div>
                    <div className="text-label text-ink-muted">
                      {product.category || 'Uncategorized'}
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <div className="text-body font-semibold text-state-danger">
                      {stock} left
                    </div>
                    <div className="text-caption text-ink-subtle">{formatINR(price)}</div>
                  </div>
                </div>
              );
            })}
            {stats.lowStockProducts.length === 0 && (
              <EmptyState
                icon={Package}
                title="All products well stocked!"
                compact
                className="text-state-success"
              />
            )}
          </div>
        </Panel>

        <Panel title="Order Status">
          {stats.statusData.length > 0 ? (
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={stats.statusData}>
                <XAxis
                  dataKey="name"
                  tick={AXIS_TICK}
                  angle={-45}
                  textAnchor="end"
                  height={80}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis tick={AXIS_TICK} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={TOOLTIP_STYLE} cursor={{ fill: 'rgba(255,255,255,0.04)' }} />
                <Bar dataKey="value" radius={[8, 8, 0, 0]}>
                  {stats.statusData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <EmptyState icon={Activity} title="No status data available" compact />
          )}
        </Panel>
      </div>

      {/* Metrics Summary Cards */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
        <Panel
          glass
          title={
            <span className="flex items-center gap-2">
              <Users className="h-5 w-5 text-accent-soft" aria-hidden="true" />
              Customer Insights
            </span>
          }
        >
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-label text-ink-muted">Repeat Customers</span>
              <span className="text-h3 font-semibold text-ink">
                {stats.conversionMetrics.repeatCustomers}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-label text-ink-muted">Avg Orders/Customer</span>
              <span className="text-h3 font-semibold text-ink">
                {stats.conversionMetrics.avgOrdersPerCustomer.toFixed(1)}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-label text-ink-muted">Customer LTV</span>
              <span className="text-h3 font-semibold text-state-success">
                {formatINR(stats.conversionMetrics.customerLifetimeValue)}
              </span>
            </div>
          </div>
        </Panel>

        <Panel
          title={
            <span className="flex items-center gap-2">
              <TrendingUp className="h-5 w-5 text-state-success" aria-hidden="true" />
              Performance Metrics
            </span>
          }
        >
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-label text-ink-muted">Active Days</span>
              <span className="text-h3 font-semibold text-ink">
                {activityData.filter(d => d.orders > 0).length}/365
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-label text-ink-muted">Best Day</span>
              <span className="text-h3 font-semibold text-ink">
                {stats.peakDay?.orders || 0} orders
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-label text-ink-muted">Consistency</span>
              <span className="text-h3 font-semibold text-ink">
                {((activityData.filter(d => d.orders > 0).length / 365) * 100).toFixed(1)}%
              </span>
            </div>
          </div>
        </Panel>

        <Panel
          title={
            <span className="flex items-center gap-2">
              <Activity className="h-5 w-5 text-accent-secondary" aria-hidden="true" />
              Data Overview
            </span>
          }
        >
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-label text-ink-muted">Date Range</span>
              <span className="text-h3 font-semibold capitalize text-ink">{dateFilter}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-label text-ink-muted">Total Records</span>
              <span className="text-h3 font-semibold text-ink">{timeSeries.length}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-label text-ink-muted">Last Updated</span>
              <span className="text-label font-semibold text-ink">
                {new Date().toLocaleTimeString()}
              </span>
            </div>
          </div>
        </Panel>
      </div>

      {/* Footer */}
      <Panel className="text-center">
        <h3 className="mb-1 text-h3 font-semibold text-ink">Analytics Dashboard</h3>
        <p className="text-label text-ink-muted">Powered by real-time database integration</p>
        <div className="mt-3 flex items-center justify-center gap-2 text-caption text-ink-subtle">
          <span
            aria-hidden="true"
            className="h-2 w-2 rounded-full bg-state-success motion-safe:animate-pulse"
          />
          <span>Live data • Auto-refreshed from your database</span>
        </div>
      </Panel>
    </div>
  );
}
