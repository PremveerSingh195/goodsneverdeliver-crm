import type { Metadata } from "next";
import Link from "next/link";
import { ROUTES } from "@/constants/routes";
import { requirePageSeller } from "@/lib/auth-guards";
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
  title: "Seller Returns",
};

export const dynamic = "force-dynamic";

export default async function SellerReturnsPage() {
  const access = await requirePageSeller();
  if (!access.allowed) return null;

  const data = await returnRefundService.listReturns(
    { page: 1, limit: 50 },
    access.context.seller.id
  );

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <Breadcrumbs
          items={[
            { label: "Seller", href: ROUTES.sellerDashboard },
            { label: "Returns" },
          ]}
        />
        <h1 className="text-2xl font-semibold tracking-tight">
          Return Requests
        </h1>
        <p className="text-sm text-muted-foreground">
          Review customer return reasons, inspect uploaded evidence, manage
          pickup/receipt progress, and communicate with buyers.
        </p>
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Return ID</TableHead>
                <TableHead>Order #</TableHead>
                <TableHead>Product</TableHead>
                <TableHead>Reason</TableHead>
                <TableHead>Evidence</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Date</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.returns.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={8}
                    className="py-10 text-center text-muted-foreground"
                  >
                    No return requests for your products.
                  </TableCell>
                </TableRow>
              ) : (
                data.returns.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell className="font-mono text-xs">
                      {r.returnNumber}
                    </TableCell>
                    <TableCell className="font-mono text-xs">
                      {r.order.orderNumber}
                    </TableCell>
                    <TableCell className="text-xs font-medium">
                      {r.product.name}
                    </TableCell>
                    <TableCell className="text-xs max-w-[220px] truncate">
                      {r.reason}
                    </TableCell>
                    <TableCell className="text-xs">
                      {r.evidenceUrls.length} file(s)
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={r.status} />
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {formatDateTime(r.createdAt)}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button size="sm" variant="outline" asChild>
                        <Link href={ROUTES.sellerReturnDetail(r.id)}>View</Link>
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
