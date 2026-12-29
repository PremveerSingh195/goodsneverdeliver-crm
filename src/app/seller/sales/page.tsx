import type { Metadata } from "next";
import Link from "next/link";
import { ROUTES } from "@/constants/routes";
import { requirePageSeller } from "@/lib/auth-guards";
import { formatCurrency } from "@/lib/money";
import { formatDateTime } from "@/lib/utils";
import { sellerOrderService } from "@/services/order.service";
import { Breadcrumbs } from "@/components/common/breadcrumbs";
import { StatusBadge } from "@/components/common/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { SelectNative } from "@/components/ui/primitives";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export const metadata: Metadata = {
  title: "Seller Sales",
};

export const dynamic = "force-dynamic";

export default async function SellerSalesPage({
  searchParams,
}: {
  searchParams: Promise<{
    search?: string;
    from?: string;
    to?: string;
    sort?: string;
  }>;
}) {
  const access = await requirePageSeller();
  if (!access.allowed) return null;

  const sp = await searchParams;
  const sort =
    sp.sort === "gross_desc" || sp.sort === "net_desc" ? sp.sort : "newest";

  const data = await sellerOrderService.listSellerSales(
    access.context.seller.id,
    {
      search: sp.search,
      from: sp.from,
      to: sp.to,
      sort,
      page: 1,
      limit: 50,
    }
  );

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <Breadcrumbs
          items={[
            { label: "Seller", href: ROUTES.sellerDashboard },
            { label: "Sales" },
          ]}
        />
        <h1 className="text-2xl font-semibold tracking-tight">Sales Ledger</h1>
        <p className="text-sm text-muted-foreground">
          Server-calculated gross sales, platform commission, refund
          deductions, and net seller earnings.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Gross Sales</p>
            <p className="text-lg font-semibold">
              {formatCurrency(data.summary.grossSales)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Net Sales</p>
            <p className="text-lg font-semibold">
              {formatCurrency(data.summary.netSales)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Platform Commission</p>
            <p className="text-lg font-semibold text-amber-700">
              -{formatCurrency(data.summary.commission)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Refund Deductions</p>
            <p className="text-lg font-semibold text-rose-700">
              -{formatCurrency(data.summary.refundDeductions)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Net Earnings</p>
            <p className="text-lg font-semibold text-emerald-700">
              {formatCurrency(data.summary.netEarnings)}
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardContent className="p-4">
          <form method="GET" className="flex flex-wrap items-center gap-3">
            <Input
              name="search"
              defaultValue={sp.search ?? ""}
              placeholder="Search order #, product, or SKU..."
              className="flex-1 min-w-[200px]"
            />
            <Input
              name="from"
              type="date"
              defaultValue={sp.from ?? ""}
              className="w-38"
            />
            <Input
              name="to"
              type="date"
              defaultValue={sp.to ?? ""}
              className="w-38"
            />
            <SelectNative name="sort" defaultValue={sort} className="w-40">
              <option value="newest">Newest First</option>
              <option value="gross_desc">Highest Gross</option>
              <option value="net_desc">Highest Net</option>
            </SelectNative>
            <Button type="submit" variant="secondary">
              Apply
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Sale ID</TableHead>
                <TableHead>Order #</TableHead>
                <TableHead>Product</TableHead>
                <TableHead>Qty</TableHead>
                <TableHead>Gross Sales</TableHead>
                <TableHead>Commission</TableHead>
                <TableHead>Refunds</TableHead>
                <TableHead>Net Earnings</TableHead>
                <TableHead>Payment</TableHead>
                <TableHead>Date</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.sales.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={10}
                    className="py-10 text-center text-muted-foreground"
                  >
                    No sales recorded for the selected filters.
                  </TableCell>
                </TableRow>
              ) : (
                data.sales.map((s) => (
                  <TableRow key={s.saleId}>
                    <TableCell className="font-mono text-xs">
                      {s.saleId.slice(0, 8)}
                    </TableCell>
                    <TableCell className="font-mono text-xs">
                      {s.sellerOrderId ? (
                        <Link
                          href={ROUTES.sellerOrderDetail(s.sellerOrderId)}
                          className="hover:underline"
                        >
                          {s.orderNumber}
                        </Link>
                      ) : (
                        s.orderNumber
                      )}
                    </TableCell>
                    <TableCell>
                      <p className="font-medium text-xs">{s.productName}</p>
                      <p className="font-mono text-[11px] text-muted-foreground">
                        {s.sku}
                      </p>
                    </TableCell>
                    <TableCell>{s.quantity}</TableCell>
                    <TableCell>{formatCurrency(s.grossSales)}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      -{formatCurrency(s.platformCommission)} ({s.commissionRate}%)
                    </TableCell>
                    <TableCell className="text-xs text-rose-700">
                      -{formatCurrency(s.refundDeductions)}
                    </TableCell>
                    <TableCell className="font-semibold text-emerald-700">
                      {formatCurrency(s.netEarnings)}
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={s.paymentStatus} />
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {formatDateTime(s.saleDate)}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
