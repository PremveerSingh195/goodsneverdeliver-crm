import type { Metadata } from "next";
import { ROUTES } from "@/constants/routes";
import { requirePageSeller } from "@/lib/auth-guards";
import { formatCurrency } from "@/lib/money";
import { formatDateTime } from "@/lib/utils";
import { sellerEarningsService } from "@/services/earnings.service";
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
  title: "Transaction History",
};

export const dynamic = "force-dynamic";

export default async function SellerTransactionsPage() {
  const access = await requirePageSeller();
  if (!access.allowed) return null;

  const data = await sellerEarningsService.listTransactions(
    access.context.seller.id,
    { page: 1, limit: 50 }
  );

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <Breadcrumbs
          items={[
            { label: "Seller", href: ROUTES.sellerDashboard },
            { label: "Transactions" },
          ]}
        />
        <h1 className="text-2xl font-semibold tracking-tight">
          Financial Transaction Ledger
        </h1>
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Order Ref</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Gross Amount</TableHead>
                <TableHead>Commission</TableHead>
                <TableHead>Refund Deduction</TableHead>
                <TableHead>Net Amount</TableHead>
                <TableHead>Settlement</TableHead>
                <TableHead>Date</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.transactions.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={8}
                    className="py-10 text-center text-muted-foreground"
                  >
                    No financial transactions recorded yet.
                  </TableCell>
                </TableRow>
              ) : (
                data.transactions.map((t) => (
                  <TableRow key={t.id}>
                    <TableCell className="font-mono text-xs">
                      {t.order?.orderNumber ?? t.referenceCode ?? "—"}
                    </TableCell>
                    <TableCell className="text-xs font-medium">{t.type}</TableCell>
                    <TableCell>{formatCurrency(t.grossAmount, t.currency)}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      -{formatCurrency(t.commissionAmount, t.currency)}
                    </TableCell>
                    <TableCell className="text-xs text-rose-700">
                      -{formatCurrency(t.refundDeduction, t.currency)}
                    </TableCell>
                    <TableCell className="font-semibold">
                      {formatCurrency(t.netAmount, t.currency)}
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={t.status} />
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {formatDateTime(t.createdAt)}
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
