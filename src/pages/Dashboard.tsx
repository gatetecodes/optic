import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import AppLayout from "@/components/AppLayout";
import { getCurrentUser } from "#/platform/auth/server/get-current-user";
import { getDashboardData } from "#/platform/reporting/server/get-dashboard-data";
import { listTenantBranches } from "#/platform/inventory/server/inventory-ops";
import {
  DollarSign,
  FlaskConical,
  AlertTriangle,
  CalendarCheck,
  TrendingUp,
  CheckCircle2,
  Clock,
  PackageCheck,
  ArrowUpRight,
  RefreshCw,
  Inbox,
  SlidersHorizontal,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CurrencyAmount } from "@/components/ui/currency-amount";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

const ACTIVITY_STYLE: Record<string, { icon: typeof Clock; color: string }> = {
  COLLECTED: { icon: CheckCircle2, color: "#22c55e" },
  READY: { icon: PackageCheck, color: "#22c55e" },
  IN_FULFILLMENT: { icon: Clock, color: "#f59e0b" },
  CONFIRMED: { icon: PackageCheck, color: "#2d8a9e" },
  CANCELLED: { icon: AlertTriangle, color: "#ef4444" },
  REFUNDED: { icon: AlertTriangle, color: "#ef4444" },
};
const activityStyle = (kind: string) => ACTIVITY_STYLE[kind] ?? { icon: Clock, color: "#2d8a9e" };

const CustomTooltip = ({ active, payload, label }: any) => {
  if (active && payload && payload.length) {
    return (
      <div className="bg-white border border-border rounded-lg p-3 shadow-sm text-xs">
        <p className="font-semibold text-foreground mb-1">{label}</p>
        <p style={{ color: "#2d8a9e" }}>
          Revenue:{" "}
          <CurrencyAmount amount={payload[0]?.value} amountClassName="font-semibold" />
        </p>
        <p className="text-muted-foreground">Orders: {payload[1]?.value}</p>
      </div>
    );
  }
  return null;
};

const DATE_PRESETS = [
  { label: "Today", value: "today" },
  { label: "Last 7 days", value: "7d" },
  { label: "Last 30 days", value: "30d" },
  { label: "This month", value: "month" },
] as const;

type DatePreset = (typeof DATE_PRESETS)[number]["value"];

function presetToDates(preset: DatePreset): { dateFrom: string; dateTo: string } {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  const fmt = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const today = fmt(now);
  if (preset === "today") return { dateFrom: today, dateTo: today };
  if (preset === "7d") {
    const d = new Date(now); d.setDate(d.getDate() - 6);
    return { dateFrom: fmt(d), dateTo: today };
  }
  if (preset === "30d") {
    const d = new Date(now); d.setDate(d.getDate() - 29);
    return { dateFrom: fmt(d), dateTo: today };
  }
  // month
  const d = new Date(now.getFullYear(), now.getMonth(), 1);
  return { dateFrom: fmt(d), dateTo: today };
}

export default function Dashboard() {
  const [refreshing, setRefreshing] = useState(false);
  const [datePreset, setDatePreset] = useState<DatePreset>("7d");
  const [branchFilter, setBranchFilter] = useState<string>("all");

  const { data: user } = useQuery({
    queryKey: ["current-user"],
    queryFn: () => getCurrentUser(),
  });

  const { data: branches = [] } = useQuery({
    queryKey: ["tenant-branches"],
    queryFn: () => listTenantBranches(),
  });

  const filters = {
    ...presetToDates(datePreset),
    branchId: branchFilter === "all" ? null : branchFilter,
  };

  const { data: dash, isPending, refetch } = useQuery({
    queryKey: ["dashboard-data", filters],
    queryFn: () => getDashboardData({ data: filters }),
  });

  const firstName = user?.displayName.split(/\s+/)[0] ?? "";
  const scopeLabel = [user?.tenantName, user?.branchName].filter(Boolean).join(" · ") || "All branches";

  const k = dash?.kpis;
  const sales = dash?.salesData ?? [];
  const products = dash?.topProducts ?? [];
  const activity = dash?.activity ?? [];

  const kpiCards = [
    {
      title: "Today's Revenue",
      value: k ? <CurrencyAmount amount={k.todaysRevenue} amountClassName="font-bold" /> : "—",
      change: k?.revenueChangePct != null ? `${k.revenueChangePct > 0 ? "+" : ""}${k.revenueChangePct}%` : "—",
      positive: (k?.revenueChangePct ?? 0) >= 0,
      icon: DollarSign,
      sub: k ? (
        <>
          vs. yesterday <CurrencyAmount amount={k.yesterdayRevenue} amountClassName="font-medium" />
        </>
      ) : "",
      color: "#2d8a9e",
      bg: "rgba(45,138,158,0.1)",
    },
    {
      title: "Active Lab Orders",
      value: String(k?.activeLabOrders ?? 0),
      change: `${k?.readyForPickup ?? 0} ready`,
      positive: true,
      icon: FlaskConical,
      sub: `${k?.readyForPickup ?? 0} ready for pickup`,
      color: "#8b5cf6",
      bg: "rgba(139,92,246,0.1)",
    },
    {
      title: "Low Stock Items",
      value: String(k?.lowStockItems ?? 0),
      change: (k?.lowStockItems ?? 0) > 0 ? "Action needed" : "All good",
      positive: (k?.lowStockItems ?? 0) === 0,
      icon: AlertTriangle,
      sub: `${k?.outOfStock ?? 0} out of stock`,
      color: "#ef4444",
      bg: "rgba(239,68,68,0.1)",
    },
    {
      title: "Today's Visits",
      value: String(k?.todaysVisits ?? 0),
      change: `${k?.remainingVisits ?? 0} remaining`,
      positive: true,
      icon: CalendarCheck,
      sub: `${k?.remainingVisits ?? 0} remaining today`,
      color: "#f59e0b",
      bg: "rgba(245,158,11,0.1)",
    },
  ];

  const handleRefresh = () => {
    setRefreshing(true);
    void refetch().finally(() => setTimeout(() => setRefreshing(false), 600));
  };

  return (
    <AppLayout title="Dashboard" subtitle={`${scopeLabel} · Live Operations`}>
      {/* Personalized greeting + filter bar */}
      <div className="mb-5 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h3
            className="text-lg font-bold text-foreground"
            style={{ fontFamily: "Sora, sans-serif" }}
          >
            {firstName ? `Welcome back, ${firstName}` : "Welcome back"}
          </h3>
          <p className="text-sm text-muted-foreground">
            Here's what's happening{user?.branchName ? ` at ${user.branchName}` : ""} today.
          </p>
        </div>

        {/* Filters */}
        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <SlidersHorizontal className="w-3.5 h-3.5" />
            Filters
          </div>
          <Select value={datePreset} onValueChange={(v) => setDatePreset(v as DatePreset)}>
            <SelectTrigger className="h-8 text-xs w-32">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {DATE_PRESETS.map((p) => (
                <SelectItem key={p.value} value={p.value} className="text-xs">
                  {p.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {branches.length > 1 && (
            <Select value={branchFilter} onValueChange={setBranchFilter}>
              <SelectTrigger className="h-8 text-xs w-36">
                <SelectValue placeholder="All branches" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all" className="text-xs">All branches</SelectItem>
                {branches.map((b) => (
                  <SelectItem key={b.id} value={b.id} className="text-xs">
                    {b.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
        {kpiCards.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <Card key={kpi.title} className="shadow-sm hover:shadow-sm transition-shadow">
              <CardContent className="p-4">
                <div className="flex items-start justify-between mb-3">
                  <div
                    className="w-10 h-10 rounded-xl flex items-center justify-center"
                    style={{ background: kpi.bg }}
                  >
                    <Icon className="w-5 h-5" style={{ color: kpi.color }} />
                  </div>
                  <Badge
                    variant="secondary"
                    className="text-xs font-semibold"
                    style={{
                      background: kpi.positive ? "rgba(34,197,94,0.1)" : "rgba(239,68,68,0.1)",
                      color: kpi.positive ? "#16a34a" : "#dc2626",
                    }}
                  >
                    <TrendingUp className="w-3 h-3 mr-1" />
                    {kpi.change}
                  </Badge>
                </div>
                <div
                  className="text-xl font-bold mb-1"
                  style={{ fontFamily: "Sora, sans-serif", color: "#0c2340" }}
                >
                  {kpi.value}
                </div>
                <div className="text-xs font-semibold text-foreground mb-0.5">{kpi.title}</div>
                <div className="text-xs text-muted-foreground">{kpi.sub}</div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Main content grid */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Sales chart + top products */}
        <div className="xl:col-span-2 space-y-6">
          {/* Area chart */}
          <Card className="shadow-sm">
            <CardHeader className="pb-2 flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-sm font-semibold" style={{ fontFamily: "Sora, sans-serif" }}>
                  Revenue · Last 7 Days
                </CardTitle>
                <p className="text-xs text-muted-foreground mt-0.5">Revenue and order count — this week</p>
              </div>
              <Button
                variant="ghost"
                size="sm"
                className="h-7 text-xs"
                onClick={handleRefresh}
                style={{ color: "#2d8a9e" }}
              >
                <RefreshCw className={`w-3 h-3 mr-1 ${refreshing ? "animate-spin" : ""}`} />
                Refresh
              </Button>
            </CardHeader>
            <CardContent className="pt-0">
              {sales.length === 0 ? (
                <div className="h-[220px] flex flex-col items-center justify-center text-center">
                  <Inbox className="w-8 h-8 text-muted-foreground/50 mb-2" />
                  <p className="text-sm font-medium text-foreground">No revenue recorded yet</p>
                  <p className="text-xs text-muted-foreground">Captured payments will appear here.</p>
                </div>
              ) : (
                <>
                  <ResponsiveContainer width="100%" height={220}>
                    <AreaChart data={sales} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                      <defs>
                        <linearGradient id="colorRevenue" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#2d8a9e" stopOpacity={0.3} />
                          <stop offset="95%" stopColor="#2d8a9e" stopOpacity={0} />
                        </linearGradient>
                        <linearGradient id="colorOrders" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#5cbdb9" stopOpacity={0.3} />
                          <stop offset="95%" stopColor="#5cbdb9" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,0,0,0.05)" />
                      <XAxis dataKey="day" tick={{ fontSize: 11, fill: "#94a3b8" }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fontSize: 11, fill: "#94a3b8" }} axisLine={false} tickLine={false} />
                      <Tooltip content={<CustomTooltip />} />
                      <Area type="monotone" dataKey="revenue" stroke="#2d8a9e" strokeWidth={2.5} fill="url(#colorRevenue)" />
                      <Area type="monotone" dataKey="orders" stroke="#5cbdb9" strokeWidth={2} fill="url(#colorOrders)" />
                    </AreaChart>
                  </ResponsiveContainer>
                  <div className="flex items-center gap-4 mt-2">
                    <div className="flex items-center gap-1.5">
                      <div className="w-3 h-0.5 rounded" style={{ background: "#2d8a9e" }} />
                      <span className="text-xs text-muted-foreground">Revenue</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <div className="w-3 h-0.5 rounded" style={{ background: "#5cbdb9" }} />
                      <span className="text-xs text-muted-foreground">Orders (count)</span>
                    </div>
                  </div>
                </>
              )}
            </CardContent>
          </Card>

          {/* Top Products */}
          <Card className="shadow-sm">
            <CardHeader className="pb-2 flex flex-row items-center justify-between">
              <CardTitle className="text-sm font-semibold" style={{ fontFamily: "Sora, sans-serif" }}>
                Top Selling Products This Week
              </CardTitle>
              <Button variant="ghost" size="sm" className="h-7 text-xs" style={{ color: "#2d8a9e" }}>
                View All <ArrowUpRight className="w-3 h-3 ml-1" />
              </Button>
            </CardHeader>
            <CardContent className="pt-0">
              {products.length === 0 ? (
                <div className="py-8 flex flex-col items-center justify-center text-center">
                  <Inbox className="w-8 h-8 text-muted-foreground/50 mb-2" />
                  <p className="text-sm font-medium text-foreground">No sales yet</p>
                  <p className="text-xs text-muted-foreground">Top products appear once orders are placed.</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {products.map((p, i) => (
                    <div key={p.name} className="flex items-center gap-3">
                      <div
                        className="w-6 h-6 rounded-md flex items-center justify-center text-xs font-bold text-white flex-shrink-0"
                        style={{ background: i === 0 ? "#2d8a9e" : i === 1 ? "#1a4a6e" : "#94a3b8" }}
                      >
                        {i + 1}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-foreground truncate">{p.name}</p>
                        <p className="text-xs text-muted-foreground">{p.sales} sold</p>
                      </div>
                      <div className="text-sm font-semibold" style={{ color: "#0c2340" }}>
                        <CurrencyAmount amount={p.revenue} amountClassName="font-semibold" />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Activity Timeline */}
        <div className="xl:col-span-1">
          <Card className="shadow-sm h-full">
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-semibold" style={{ fontFamily: "Sora, sans-serif" }}>
                  Live Activity
                </CardTitle>
                <Badge variant="secondary" className="text-xs">
                  Live
                  <span className="ml-1.5 w-1.5 h-1.5 rounded-full bg-green-500 inline-block animate-pulse" />
                </Badge>
              </div>
              <p className="text-xs text-muted-foreground">Latest activity updates</p>
            </CardHeader>
            <CardContent className="pt-0">
              {isPending ? (
                <p className="py-8 text-center text-sm text-muted-foreground">Loading activity…</p>
              ) : activity.length === 0 ? (
                <div className="py-8 flex flex-col items-center justify-center text-center">
                  <Inbox className="w-8 h-8 text-muted-foreground/50 mb-2" />
                  <p className="text-sm font-medium text-foreground">No recent activity</p>
                  <p className="text-xs text-muted-foreground">Order updates will show up here.</p>
                </div>
              ) : (
                <div className="space-y-0">
                  {activity.map((item, i) => {
                    const style = activityStyle(item.kind);
                    const Icon = style.icon;
                    return (
                      <div key={item.id} className="flex gap-3 relative">
                        {i < activity.length - 1 && (
                          <div className="absolute left-3 top-6 bottom-0 w-px" style={{ background: "rgba(0,0,0,0.06)" }} />
                        )}
                        <div
                          className="w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0 mt-1 z-10"
                          style={{ background: `${style.color}18` }}
                        >
                          <Icon className="w-3 h-3" style={{ color: style.color }} />
                        </div>
                        <div className="flex-1 pb-4">
                          <p className="text-xs font-medium text-foreground leading-tight">{item.text}</p>
                          <div className="flex items-center gap-2 mt-0.5">
                            <span className="text-xs" style={{ color: "#2d8a9e" }}>
                              {item.patient}
                            </span>
                            <span className="text-xs text-muted-foreground">·</span>
                            <span className="text-xs text-muted-foreground">{item.time}</span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </AppLayout>
  );
}
