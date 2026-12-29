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
  title: "Seller Orders",
};

export const dynamic = "force-dynamic";

export default async function SellerOrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ search?: string; status?: string }>;
}) {
  const access = await requirePageSeller();
  if (!access.allowed) return null;

  const sp = await searchParams;
  const data = await sellerOrderService.listSellerOrders(
    access.context.seller.id,
    {
      search: sp.search,
      status: sp.status as never,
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
            { label: "Orders" },
          ]}
        />
        <h1 className="text-2xl font-semibold tracking-tight">
          Order Fulfillment
        </h1>
        <p className="text-sm text-muted-foreground">
          Strictly scoped to your portion of customer orders. Other sellers&apos;
          items and financials are never visible.
        </p>
      </div>

      <Card>
        <CardContent className="p-4">
          <form method="GET" className="flex flex-wrap items-center gap-3">
            <Input
              name="search"
              defaultValue={sp.search ?? ""}
              placeholder="Search order #, sub-order #, or customer..."
              className="flex-1 min-w-[220px]"
            />
            <SelectNative
              name="status"
              defaultValue={sp.status ?? ""}
              className="w-48"
            >
              <option value="">All Fulfillment Statuses</option>
              <option value="PENDING">Pending</option>
              <option value="ACCEPTED">Accepted</option>
              <option value="PROCESSING">Processing</option>
              <option value="READY_TO_SHIP">Ready to Ship</option>
              <option value="SHIPPED">Shipped</option>
              <option value="DELIVERED">Delivered</option>
              <option value="CANCELLATION_REQUESTED">Cancel Requested</option>
              <option value="CANCELLED">Cancelled</option>
            </SelectNative>
            <Button type="submit" variant="secondary">
              Filter
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Sub-Order #</TableHead>
                <TableHead>Order #</TableHead>
                <TableHead>Customer</TableHead>
                <TableHead>Items</TableHead>
                <TableHead>Subtotal</TableHead>
                <TableHead>Payment</TableHead>
                <TableHead>Fulfillment</TableHead>
                <TableHead>Order Date</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.orders.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={9}
                    className="py-10 text-center text-muted-foreground"
                  >
                    No seller orders yet.
                  </TableCell>
                </TableRow>
              ) : (
                data.orders.map((o) => (
                  <TableRow key={o.id}>
                    <TableCell className="font-mono text-xs font-medium">
                      {o.sellerOrderNumber}
                    </TableCell>
                    <TableCell className="font-mono text-xs">
                      {o.orderNumber}
                    </TableCell>
                    <TableCell className="text-xs">
                      <p className="font-medium">{o.customerName}</p>
                      <p className="text-muted-foreground">
                        {o.shippingCity}, {o.shippingState}
                      </p>
                    </TableCell>
                    <TableCell className="text-xs">
                      {o.items.map((i) => `${i.productName} ×${i.quantity}`).join(", ")}
                    </TableCell>
                    <TableCell className="font-medium">
                      {formatCurrency(o.subtotalAmount, o.currency)}
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={o.paymentStatus} />
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={o.status} />
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {formatDateTime(o.createdAt)}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button size="sm" variant="outline" asChild>
                        <Link href={ROUTES.sellerOrderDetail(o.id)}>
                          Manage
                        </Link>
                      </Button>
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
