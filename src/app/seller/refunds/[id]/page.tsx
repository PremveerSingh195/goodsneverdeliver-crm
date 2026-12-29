import type { Metadata } from "next";
import { ROUTES } from "@/constants/routes";
import { requirePageSeller } from "@/lib/auth-guards";
import { formatCurrency } from "@/lib/money";
import { formatDateTime } from "@/lib/utils";
import { returnRefundService } from "@/services/return-refund.service";
import { Breadcrumbs } from "@/components/common/breadcrumbs";
import { StatusBadge } from "@/components/common/status-badge";
import { SellerRefundResponse } from "@/components/orders/seller-refund-response";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata: Metadata = {
  title: "Refund Details",
};

export const dynamic = "force-dynamic";

export default async function SellerRefundDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const access = await requirePageSeller();
  if (!access.allowed) return null;

  const { id } = await params;
  const rf = await returnRefundService.getRefundDetail(
    id,
    access.context.seller.id
  );

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <Breadcrumbs
          items={[
            { label: "Seller", href: ROUTES.sellerDashboard },
            { label: "Refunds", href: ROUTES.sellerRefunds },
            { label: rf.refundNumber },
          ]}
        />
        <div className="flex items-center gap-2.5">
          <h1 className="text-2xl font-semibold tracking-tight">
            {rf.refundNumber}
          </h1>
          <StatusBadge status={rf.status} />
        </div>
        <p className="text-sm text-muted-foreground">
          Order {rf.order.orderNumber} · Refund Amount:{" "}
          <strong>{formatCurrency(rf.amount, rf.currency)}</strong>
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-semibold">
              Refund & Payment Verification
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5 text-sm">
            <p>
              <strong>Reason:</strong> {rf.reason}
            </p>
            <p>
              <strong>Order Payment Status:</strong> {rf.order.paymentStatus}
            </p>
            {rf.refund ? (
              <div className="rounded border border-border bg-muted/20 p-3 text-xs space-y-1">
                <p>
                  <strong>Razorpay Refund ID:</strong>{" "}
                  <span className="font-mono">
                    {rf.refund.razorpayRefundId ?? "Pending"}
                  </span>
                </p>
                <p>
                  <strong>Provider Status:</strong> {rf.refund.status}
                </p>
                {rf.refund.processedAt ? (
                  <p>
                    <strong>Processed At:</strong>{" "}
                    {formatDateTime(rf.refund.processedAt)}
                  </p>
                ) : null}
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">
                No payment-gateway refund executed yet.
              </p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-semibold">
              Refund History
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            {rf.history.length === 0 ? (
              <p className="text-muted-foreground">No history events yet.</p>
            ) : (
              rf.history.map((h) => (
                <div
                  key={h.id}
                  className="rounded border border-border p-2.5 space-y-1"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold">
                      {h.fromStatus ?? "CREATED"} → {h.toStatus}
                    </span>
                    <span className="text-muted-foreground">
                      {formatDateTime(h.createdAt)}
                    </span>
                  </div>
                  {h.note ? <p>{h.note}</p> : null}
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      <SellerRefundResponse
        refundId={rf.id}
        status={rf.status}
        existingResponse={rf.sellerResponse}
      />
    </div>
  );
}
