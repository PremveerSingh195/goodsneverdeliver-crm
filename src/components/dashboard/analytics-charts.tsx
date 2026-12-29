"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatCurrency } from "@/lib/money";

export interface TimeSeriesPoint {
  date: string;
  sales: number;
  orders: number;
  netRevenue: number;
}

export interface BestSellerPoint {
  productId: string;
  productName: string;
  unitsSold: number;
  grossRevenue: number;
  netRevenue: number;
}

function SvgAreaTrendChart({
  data,
  valueKey,
  strokeColor,
  fillColor,
  valueFormatter,
}: {
  data: TimeSeriesPoint[];
  valueKey: "sales" | "orders" | "netRevenue";
  strokeColor: string;
  fillColor: string;
  valueFormatter: (v: number) => string;
}) {
  if (data.length === 0) {
    return (
      <div className="flex h-48 items-center justify-center text-xs text-muted-foreground">
        No activity recorded in this period yet.
      </div>
    );
  }

  const width = 560;
  const height = 180;
  const padX = 16;
  const padY = 18;
  const values = data.map((d) => d[valueKey]);
  const maxVal = Math.max(...values, 1);

  const points = data.map((d, idx) => {
    const x =
      data.length === 1
        ? width / 2
        : padX + (idx / (data.length - 1)) * (width - padX * 2);
    const y =
      height - padY - (d[valueKey] / maxVal) * (height - padY * 2);
    return { x, y, item: d };
  });

  const linePath = points
    .map((p, idx) => `${idx === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(" ");

  const areaPath =
    points.length > 0
      ? `${linePath} L ${points[points.length - 1]!.x.toFixed(1)} ${height - padY} L ${points[0]!.x.toFixed(1)} ${height - padY} Z`
      : "";

  const latest = data[data.length - 1]!;

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span>Peak: {valueFormatter(maxVal)}</span>
        <span>
          Latest ({latest.date}):{" "}
          <strong className="text-foreground">
            {valueFormatter(latest[valueKey])}
          </strong>
        </span>
      </div>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-44 w-full overflow-visible"
      >
        <line
          x1={padX}
          y1={height - padY}
          x2={width - padX}
          y2={height - padY}
          stroke="#e2e8f0"
          strokeWidth="1"
        />
        <line
          x1={padX}
          y1={padY}
          x2={width - padX}
          y2={padY}
          stroke="#f1f5f9"
          strokeDasharray="4 4"
          strokeWidth="1"
        />
        {points.length > 1 ? (
          <>
            <path d={areaPath} fill={fillColor} />
            <path
              d={linePath}
              fill="none"
              stroke={strokeColor}
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
          </>
        ) : null}
        {points.map((p) => (
          <circle
            key={p.item.date}
            cx={p.x}
            cy={p.y}
            r="3.5"
            fill={strokeColor}
          >
            <title>
              {p.item.date}: {valueFormatter(p.item[valueKey])}
            </title>
          </circle>
        ))}
      </svg>
    </div>
  );
}

export function AnalyticsCharts({
  timeSeries,
  bestSellingProducts,
}: {
  timeSeries: TimeSeriesPoint[];
  bestSellingProducts: BestSellerPoint[];
}) {
  const maxBestRevenue = Math.max(
    ...bestSellingProducts.map((b) => b.grossRevenue),
    1
  );

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-semibold">Sales Over Time</CardTitle>
        </CardHeader>
        <CardContent>
          <SvgAreaTrendChart
            data={timeSeries}
            valueKey="sales"
            strokeColor="#0f172a"
            fillColor="rgba(15, 23, 42, 0.08)"
            valueFormatter={(v) => formatCurrency(v)}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-semibold">Orders Over Time</CardTitle>
        </CardHeader>
        <CardContent>
          <SvgAreaTrendChart
            data={timeSeries}
            valueKey="orders"
            strokeColor="#0284c7"
            fillColor="rgba(2, 132, 199, 0.1)"
            valueFormatter={(v) => `${Math.round(v)} orders`}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-semibold">
            Net Revenue Trends
          </CardTitle>
        </CardHeader>
        <CardContent>
          <SvgAreaTrendChart
            data={timeSeries}
            valueKey="netRevenue"
            strokeColor="#059669"
            fillColor="rgba(5, 150, 105, 0.1)"
            valueFormatter={(v) => formatCurrency(v)}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-semibold">
            Best-Selling Products
          </CardTitle>
        </CardHeader>
        <CardContent>
          {bestSellingProducts.length === 0 ? (
            <div className="flex h-44 items-center justify-center text-xs text-muted-foreground">
              No product sales recorded in this period.
            </div>
          ) : (
            <div className="space-y-3 pt-1">
              {bestSellingProducts.map((item) => {
                const widthPct = Math.max(
                  6,
                  Math.round((item.grossRevenue / maxBestRevenue) * 100)
                );
                return (
                  <div key={item.productId} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium truncate max-w-[60%]">
                        {item.productName}
                      </span>
                      <span className="text-muted-foreground">
                        {item.unitsSold} sold ·{" "}
                        <strong className="text-foreground">
                          {formatCurrency(item.grossRevenue)}
                        </strong>
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
                      <div
                        className="h-full rounded-full bg-primary transition-all"
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
