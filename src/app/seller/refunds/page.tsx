import type { Metadata } from "next";
import Link from "next/link";
import { ROUTES } from "@/constants/routes";
import { requirePageSeller } from "@/lib/auth-guards";
import { formatCurrency } from "@/lib/money";
import { formatDateTime } from "@/lib/utils";
import { returnRefundService } from "@/services/return-refund.service";
import { Breadcrumbs } from "@/components/common/breadcrumbs";
import { StatusBadge } from "@/components/common/status-badge";
import { Button } from "@/components/ui/button";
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
  title: "Seller Refunds",
};

export const dynamic = "force-dynamic";

export default async function SellerRefundsPage() {
  const access = await requirePageSeller();
  if (!access.allowed) return null;

  const data = await returnRefundService.listRefundRequests(
    { page: 1, limit: 50 },
    access.context.seller.id
  );

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <Breadcrumbs
          items={[
            { label: "Seller", href: ROUTES.sellerDashboard },
            { label: "Refunds" },
          ]}
        />
        <h1 className="text-2xl font-semibold tracking-tight">
          Refund Requests
        </h1>
        <p className="text-sm text-muted-foreground">
          Track customer refund requests and Razorpay settlement results.
          Actual refund execution is verified strictly by the payment backend.
        </p>
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Refund #</TableHead>
                <TableHead>Order #</TableHead>
                <TableHead>Amount</TableHead>
                <TableHead>Reason</TableHead>
                <TableHead>Gateway Status</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Requested</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.refunds.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={8}
                    className="py-10 text-center text-muted-foreground"
                  >
                    No refund requests for your seller orders.
                  </TableCell>
                </TableRow>
              ) : (
                data.refunds.map((rf) => (
                  <TableRow key={rf.id}>
                    <TableCell className="font-mono text-xs">
                      {rf.refundNumber}
                    </TableCell>
                    <TableCell className="font-mono text-xs">
                      {rf.order.orderNumber}
                    </TableCell>
                    <TableCell className="font-medium">
                      {formatCurrency(rf.amount, rf.currency)}
                    </TableCell>
                    <TableCell className="text-xs max-w-[220px] truncate">
                      {rf.reason}
                    </TableCell>
                    <TableCell className="text-xs font-mono">
                      {rf.refund ? (
                        <span>
                          {rf.refund.razorpayRefundId ?? "Pending"} (
                          {rf.refund.status})
                        </span>
                      ) : (
                        <span className="text-muted-foreground">
                          Awaiting review
                        </span>
                      )}
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={rf.status} />
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {formatDateTime(rf.createdAt)}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button size="sm" variant="outline" asChild>
                        <Link href={ROUTES.sellerRefundDetail(rf.id)}>
                          View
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
