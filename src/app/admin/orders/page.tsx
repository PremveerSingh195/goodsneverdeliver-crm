import type { Metadata } from "next";
import Link from "next/link";
import { ROUTES } from "@/constants/routes";
import { formatCurrency } from "@/lib/money";
import { formatDateTime } from "@/lib/utils";
import { sellerOrderService } from "@/services/order.service";
import { Breadcrumbs } from "@/components/common/breadcrumbs";
import { StatusBadge } from "@/components/common/status-badge";
import { Card, CardContent } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export const metadata: Metadata = {
  title: "Marketplace Seller Orders",
};

export const dynamic = "force-dynamic";

export default async function AdminOrdersPage() {
  const data = await sellerOrderService.adminListOrders({
    page: 1,
    limit: 50,
  });

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <Breadcrumbs
          items={[
            { label: "Admin", href: ROUTES.adminDashboard },
            { label: "Orders" },
          ]}
        />
        <h1 className="text-2xl font-semibold tracking-tight">
          Seller Sub-Orders
        </h1>
        <p className="text-sm text-muted-foreground">
          Monitor fulfillment progress, platform commission, and payment states
          across all vendors.
        </p>
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Sub-Order</TableHead>
                <TableHead>Order #</TableHead>
                <TableHead>Seller / Store</TableHead>
                <TableHead>Customer</TableHead>
                <TableHead>Subtotal</TableHead>
                <TableHead>Commission</TableHead>
                <TableHead>Seller Net</TableHead>
                <TableHead>Payment</TableHead>
                <TableHead>Fulfillment</TableHead>
                <TableHead>Date</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.orders.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={10}
                    className="py-10 text-center text-muted-foreground"
                  >
                    No seller orders placed yet.
                  </TableCell>
                </TableRow>
              ) : (
                data.orders.map((o) => (
                  <TableRow key={o.id}>
                    <TableCell className="font-mono text-xs">
                      {o.sellerOrderNumber}
                    </TableCell>
                    <TableCell className="font-mono text-xs">
                      {o.order.orderNumber}
                    </TableCell>
                    <TableCell className="text-xs">
                      <Link
                        href={ROUTES.adminSellerDetail(o.seller.id)}
                        className="font-medium hover:underline"
                      >
                        {o.seller.store?.storeName ?? o.seller.sellerCode}
                      </Link>
                    </TableCell>
                    <TableCell className="text-xs">{o.order.user.name}</TableCell>
                    <TableCell>{formatCurrency(o.subtotalAmount, o.currency)}</TableCell>
                    <TableCell>{formatCurrency(o.commissionAmount, o.currency)}</TableCell>
                    <TableCell>{formatCurrency(o.netAmount, o.currency)}</TableCell>
                    <TableCell>
                      <StatusBadge status={o.order.paymentStatus} />
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={o.status} />
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {formatDateTime(o.createdAt)}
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
