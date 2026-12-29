import type { Metadata } from "next";
import { ROUTES } from "@/constants/routes";
import { requirePageSeller } from "@/lib/auth-guards";
import { formatCurrency } from "@/lib/money";
import { formatDateTime } from "@/lib/utils";
import { sellerOrderService } from "@/services/order.service";
import { Breadcrumbs } from "@/components/common/breadcrumbs";
import { StatusBadge } from "@/components/common/status-badge";
import { SellerOrderActions } from "@/components/orders/seller-order-actions";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export const metadata: Metadata = {
  title: "Seller Order Details",
};

export const dynamic = "force-dynamic";

export default async function SellerOrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const access = await requirePageSeller();
  if (!access.allowed) return null;

  const { id } = await params;
  const order = await sellerOrderService.getSellerOrderDetail(
    access.context.seller.id,
    id
  );

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <Breadcrumbs
          items={[
            { label: "Seller", href: ROUTES.sellerDashboard },
            { label: "Orders", href: ROUTES.sellerOrders },
            { label: order.sellerOrderNumber },
          ]}
        />
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="text-2xl font-semibold tracking-tight">
            {order.sellerOrderNumber}
          </h1>
          <StatusBadge status={order.status} />
          <StatusBadge status={order.paymentStatus} />
        </div>
        <p className="text-sm text-muted-foreground">
          Customer Order {order.orderNumber} · Placed{" "}
          {formatDateTime(order.createdAt)}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-sm font-semibold">
              Your Order Items (Seller Scoped)
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Product</TableHead>
                  <TableHead>SKU</TableHead>
                  <TableHead>Qty</TableHead>
                  <TableHead>Unit Price</TableHead>
                  <TableHead>Total</TableHead>
                  <TableHead>Net</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {order.items.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell>
                      <p className="font-medium text-xs">{item.productName}</p>
                      {item.variantName ? (
                        <p className="text-[11px] text-muted-foreground">
                          {item.variantName}
                        </p>
                      ) : null}
                    </TableCell>
                    <TableCell className="font-mono text-xs">
                      {item.sku}
                    </TableCell>
                    <TableCell>{item.quantity}</TableCell>
                    <TableCell>
                      {formatCurrency(item.unitPrice, order.currency)}
                    </TableCell>
                    <TableCell>
                      {formatCurrency(item.totalPrice, order.currency)}
                    </TableCell>
                    <TableCell className="font-medium text-emerald-700">
                      {formatCurrency(
                        item.sellerNetAmount ?? item.totalPrice,
                        order.currency
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-semibold">
              Shipping & Customer Summary
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-xs">
            <div>
              <p className="text-muted-foreground">Customer</p>
              <p className="font-medium">{order.customer.name}</p>
              {order.customer.phone ? <p>{order.customer.phone}</p> : null}
            </div>
            {order.shippingAddress ? (
              <div>
                <p className="text-muted-foreground">Shipping Address</p>
                <p>{order.shippingAddress.fullName}</p>
                <p>{order.shippingAddress.line1}</p>
                {order.shippingAddress.line2 ? (
                  <p>{order.shippingAddress.line2}</p>
                ) : null}
                <p>
                  {order.shippingAddress.city}, {order.shippingAddress.state}{" "}
                  {order.shippingAddress.postalCode},{" "}
                  {order.shippingAddress.country}
                </p>
              </div>
            ) : null}
            <div>
              <p className="text-muted-foreground">Shipping Tier</p>
              <p className="font-medium">{order.shippingMethodName}</p>
            </div>
            <div className="border-t border-border pt-2 space-y-1">
              <div className="flex justify-between">
                <span>Your Subtotal</span>
                <span>{formatCurrency(order.subtotalAmount, order.currency)}</span>
              </div>
              <div className="flex justify-between text-muted-foreground">
                <span>Platform Commission</span>
                <span>
                  -{formatCurrency(order.commissionAmount, order.currency)}
                </span>
              </div>
              <div className="flex justify-between font-semibold text-emerald-700">
                <span>Your Net Earnings</span>
                <span>{formatCurrency(order.netAmount, order.currency)}</span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <SellerOrderActions
        sellerOrderId={order.id}
        currentStatus={order.status}
        paymentStatus={order.paymentStatus}
        initialCarrier={order.carrier}
        initialTracking={order.trackingNumber}
      />

      <Card>
        <CardHeader>
          <CardTitle className="text-sm font-semibold">
            Fulfillment Timeline
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-xs">
          {order.statusHistory.map((h) => (
            <div
              key={h.id}
              className="flex items-center justify-between rounded border border-border px-3 py-2"
            >
              <div>
                <span className="font-semibold">
                  {h.fromStatus ?? "CREATED"} → {h.toStatus}
                </span>
                {h.note ? (
                  <p className="text-muted-foreground">{h.note}</p>
                ) : null}
              </div>
              <span className="text-muted-foreground">
                {formatDateTime(h.createdAt)}
              </span>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
