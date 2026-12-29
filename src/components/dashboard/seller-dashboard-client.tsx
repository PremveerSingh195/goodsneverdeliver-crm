"use client";

import { useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  Boxes,
  CheckCircle2,
  Clock,
  IndianRupee,
  Package,
  Plus,
  Receipt,
  RotateCcw,
  ShoppingBag,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { ROUTES } from "@/constants/routes";
import { formatCurrency } from "@/lib/money";
import { formatDateTime } from "@/lib/utils";
import { useAppDispatch, useAppSelector } from "@/redux/hooks";
import {
  type DashboardDateRange,
  setCustomDateRange,
  setDashboardRange,
} from "@/redux/features/uiSlice";
import {
  AnalyticsCharts,
  type BestSellerPoint,
  type TimeSeriesPoint,
} from "@/components/dashboard/analytics-charts";
import { MetricCard } from "@/components/common/metric-card";
import { StatusBadge } from "@/components/common/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export interface SellerDashboardPayload {
  range: { from: string; to: string };
  kpis: {
    totalSales: number;
    totalOrders: number;
    totalProducts: number;
    activeProducts: number;
    pendingOrders: number;
    deliveredOrders: number;
    returnRequests: number;
    refundRequests: number;
    totalEarnings: number;
    pendingEarnings: number;
    availableBalance: number;
    paidBalance: number;
    lowStockCount: number;
  };
  charts: {
    timeSeries: TimeSeriesPoint[];
    bestSellingProducts: BestSellerPoint[];
  };
  recentOrders: Array<{
    id: string;
    sellerOrderNumber: string;
    orderNumber: string;
    customerName: string;
    status: string;
    paymentStatus: string;
    subtotalAmount: number;
    netAmount: number;
    itemCount: number;
    createdAt: string | Date;
  }>;
  recentSales: Array<{
    id: string;
    sellerOrderNumber: string;
    orderNumber: string;
    grossAmount: number;
    commissionAmount: number;
    netAmount: number;
    paymentStatus: string;
    createdAt: string | Date;
  }>;
  lowStockAlerts: Array<{
    id: string;
    name: string;
    sku: string;
    availableStock: number;
    threshold: number;
  }>;
  recentNotifications: Array<{
    id: string;
    type: string;
    title: string;
    message: string;
    isRead: boolean;
    createdAt: string | Date;
  }>;
}

const RANGE_OPTIONS: Array<{ value: DashboardDateRange; label: string }> = [
  { value: "today", label: "Today" },
  { value: "7d", label: "Last 7 days" },
  { value: "30d", label: "Last 30 days" },
  { value: "90d", label: "Last 90 days" },
];

export function SellerDashboardClient({
  initialData,
}: {
  initialData: SellerDashboardPayload;
}) {
  const dispatch = useAppDispatch();
  const activeRange = useAppSelector((s) => s.ui.dashboardRange);
  const [data, setData] = useState(initialData);
  const [loading, setLoading] = useState(false);
  const [fromInput, setFromInput] = useState("");
  const [toInput, setToInput] = useState("");

  async function fetchRange(
    range: DashboardDateRange,
    from?: string,
    to?: string
  ) {
    setLoading(true);
    try {
      const params = new URLSearchParams({ range });
      if (from) params.set("from", from);
      if (to) params.set("to", to);
      const res = await fetch(`/api/seller/dashboard?${params.toString()}`, {
        credentials: "include",
      });
      const json = (await res.json()) as {
        success: boolean;
        data?: SellerDashboardPayload;
      };
      if (res.ok && json.success && json.data) {
        setData(json.data);
      }
    } finally {
      setLoading(false);
    }
  }

  function handleSelectRange(range: DashboardDateRange) {
    dispatch(setDashboardRange(range));
    void fetchRange(range);
  }

  function handleApplyCustom() {
    if (!fromInput || !toInput) return;
    dispatch(setCustomDateRange({ from: fromInput, to: toInput }));
    void fetchRange("custom", fromInput, toInput);
  }

  const k = data.kpis;

  return (
    <div className="space-y-6">
      {/* Filter & Quick Actions Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {RANGE_OPTIONS.map((opt) => (
            <Button
              key={opt.value}
              size="sm"
              variant={activeRange === opt.value ? "default" : "outline"}
              disabled={loading}
              onClick={() => handleSelectRange(opt.value)}
            >
              {opt.label}
            </Button>
          ))}

          <div className="flex items-center gap-1.5 pl-1">
            <Input
              type="date"
              value={fromInput}
              onChange={(e) => setFromInput(e.target.value)}
              className="h-8 w-34 text-xs"
            />
            <span className="text-xs text-muted-foreground">to</span>
            <Input
              type="date"
              value={toInput}
              onChange={(e) => setToInput(e.target.value)}
              className="h-8 w-34 text-xs"
            />
            <Button
              size="sm"
              variant={activeRange === "custom" ? "default" : "secondary"}
              disabled={!fromInput || !toInput || loading}
              onClick={handleApplyCustom}
            >
              Apply
            </Button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" asChild>
            <Link href={ROUTES.sellerProductCreate}>
              <Plus className="size-3.5" /> Add Product
            </Link>
          </Button>
          <Button size="sm" variant="outline" asChild>
            <Link href={ROUTES.sellerOrders}>Manage Orders</Link>
          </Button>
          <Button size="sm" variant="outline" asChild>
            <Link href={ROUTES.sellerInventory}>Update Stock</Link>
          </Button>
        </div>
      </div>

      {/* 12 Core Seller Metrics */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          title="Total Sales"
          value={formatCurrency(k.totalSales)}
          icon={TrendingUp}
        />
        <MetricCard
          title="Total Orders"
          value={k.totalOrders}
          icon={ShoppingBag}
        />
        <MetricCard
          title="Total Products"
          value={k.totalProducts}
          icon={Package}
        />
        <MetricCard
          title="Active Products"
          value={k.activeProducts}
          icon={CheckCircle2}
          tone="success"
        />
        <MetricCard
          title="Pending Orders"
          value={k.pendingOrders}
          icon={Clock}
          tone={k.pendingOrders > 0 ? "warning" : "default"}
        />
        <MetricCard
          title="Delivered Orders"
          value={k.deliveredOrders}
          icon={CheckCircle2}
          tone="success"
        />
        <MetricCard
          title="Return Requests"
          value={k.returnRequests}
          icon={RotateCcw}
          tone={k.returnRequests > 0 ? "warning" : "default"}
        />
        <MetricCard
          title="Refund Requests"
          value={k.refundRequests}
          icon={Receipt}
        />
        <MetricCard
          title="Total Earnings"
          value={formatCurrency(k.totalEarnings)}
          icon={IndianRupee}
          tone="success"
        />
        <MetricCard
          title="Pending Earnings"
          value={formatCurrency(k.pendingEarnings)}
          icon={Clock}
        />
        <MetricCard
          title="Available Balance"
          value={formatCurrency(k.availableBalance)}
          icon={Wallet}
          tone="success"
        />
        <MetricCard
          title="Low-Stock Products"
          value={k.lowStockCount}
          icon={Boxes}
          tone={k.lowStockCount > 0 ? "danger" : "default"}
        />
      </div>

      {/* Charts */}
      <AnalyticsCharts
        timeSeries={data.charts.timeSeries}
        bestSellingProducts={data.charts.bestSellingProducts}
      />

      {/* Operational Widgets */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <CardTitle className="text-sm font-semibold">Recent Orders</CardTitle>
            <Button variant="ghost" size="sm" asChild>
              <Link href={ROUTES.sellerOrders}>
                View all <ArrowRight className="size-3.5" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Sub-Order</TableHead>
                  <TableHead>Customer</TableHead>
                  <TableHead>Amount</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.recentOrders.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={4}
                      className="py-6 text-center text-muted-foreground"
                    >
                      No orders yet.
                    </TableCell>
                  </TableRow>
                ) : (
                  data.recentOrders.map((o) => (
                    <TableRow key={o.id}>
                      <TableCell>
                        <Link
                          href={ROUTES.sellerOrderDetail(o.id)}
                          className="font-mono text-xs font-medium hover:underline"
                        >
                          {o.sellerOrderNumber}
                        </Link>
                      </TableCell>
                      <TableCell className="text-xs">{o.customerName}</TableCell>
                      <TableCell className="text-xs font-medium">
                        {formatCurrency(o.subtotalAmount)}
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={o.status} />
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <CardTitle className="text-sm font-semibold">Recent Sales</CardTitle>
            <Button variant="ghost" size="sm" asChild>
              <Link href={ROUTES.sellerSales}>
                Full ledger <ArrowRight className="size-3.5" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Order #</TableHead>
                  <TableHead>Gross</TableHead>
                  <TableHead>Commission</TableHead>
                  <TableHead>Net</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.recentSales.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={4}
                      className="py-6 text-center text-muted-foreground"
                    >
                      No sales recorded in this period.
                    </TableCell>
                  </TableRow>
                ) : (
                  data.recentSales.map((s) => (
                    <TableRow key={s.id}>
                      <TableCell className="font-mono text-xs">
                        {s.orderNumber}
                      </TableCell>
                      <TableCell className="text-xs">
                        {formatCurrency(s.grossAmount)}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        -{formatCurrency(s.commissionAmount)}
                      </TableCell>
                      <TableCell className="text-xs font-semibold text-emerald-700">
                        {formatCurrency(s.netAmount)}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <AlertTriangle className="size-4 text-amber-600" />
              Low-Stock Alerts
            </CardTitle>
            <Button variant="ghost" size="sm" asChild>
              <Link href={ROUTES.sellerInventory}>Restock</Link>
            </Button>
          </CardHeader>
          <CardContent className="space-y-2">
            {data.lowStockAlerts.length === 0 ? (
              <p className="text-xs text-muted-foreground py-4 text-center">
                All active products are stocked above threshold.
              </p>
            ) : (
              data.lowStockAlerts.map((item) => (
                <div
                  key={`${item.id}-${item.sku}`}
                  className="flex items-center justify-between rounded-lg border border-border px-3 py-2 text-xs"
                >
                  <div>
                    <p className="font-medium">{item.name}</p>
                    <p className="font-mono text-muted-foreground">{item.sku}</p>
                  </div>
                  <span className="font-semibold text-rose-700">
                    {item.availableStock} left (min {item.threshold})
                  </span>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <Bell className="size-4 text-sky-600" />
              Recent Notifications
            </CardTitle>
            <Button variant="ghost" size="sm" asChild>
              <Link href={ROUTES.sellerNotifications}>All notifications</Link>
            </Button>
          </CardHeader>
          <CardContent className="space-y-2">
            {data.recentNotifications.length === 0 ? (
              <p className="text-xs text-muted-foreground py-4 text-center">
                No notifications yet.
              </p>
            ) : (
              data.recentNotifications.map((n) => (
                <div
                  key={n.id}
                  className="rounded-lg border border-border px-3 py-2 text-xs space-y-0.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium">{n.title}</span>
                    <span className="text-[11px] text-muted-foreground">
                      {formatDateTime(n.createdAt)}
                    </span>
                  </div>
                  <p className="text-muted-foreground">{n.message}</p>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
