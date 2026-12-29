import type { Metadata } from "next";
import Link from "next/link";
import { ROUTES } from "@/constants/routes";
import { requirePageSeller } from "@/lib/auth-guards";
import { formatCurrency } from "@/lib/money";
import { formatDateTime } from "@/lib/utils";
import { sellerEarningsService } from "@/services/earnings.service";
import { Breadcrumbs } from "@/components/common/breadcrumbs";
import { StatusBadge } from "@/components/common/status-badge";
import { Button } from "@/components/ui/button";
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
  title: "Seller Payouts",
};

export const dynamic = "force-dynamic";

export default async function SellerPayoutsPage() {
  const access = await requirePageSeller();
  if (!access.allowed) return null;

  const [earnings, payoutsData] = await Promise.all([
    sellerEarningsService.getEarningsSummary(access.context.seller.id),
    sellerEarningsService.listPayouts(access.context.seller.id, {
      page: 1,
      limit: 30,
    }),
  ]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <Breadcrumbs
            items={[
              { label: "Seller", href: ROUTES.sellerDashboard },
              { label: "Payouts" },
            ]}
          />
          <h1 className="text-2xl font-semibold tracking-tight">Payouts</h1>
          <p className="text-sm text-muted-foreground">
            Track verified marketplace disbursements. Payouts are never
            simulated without actual settlement records.
          </p>
        </div>

        <Button variant="outline" size="sm" asChild>
          <Link href={ROUTES.sellerSettings}>Manage Bank Details</Link>
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-sm font-semibold">
            Payout Summary
          </CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-3 text-sm">
          <div>
            <p className="text-xs text-muted-foreground">Available for Payout</p>
            <p className="text-xl font-semibold text-emerald-700">
              {formatCurrency(earnings.summary.availableBalance)}
            </p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Total Paid Out</p>
            <p className="text-xl font-semibold">
              {formatCurrency(earnings.summary.paidBalance)}
            </p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Destination Account</p>
            <p className="font-medium">
              {earnings.payoutAccount?.maskedAccountNumber
                ? `${earnings.payoutAccount.bankName} (${earnings.payoutAccount.maskedAccountNumber})`
                : "Not configured"}
            </p>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Payout #</TableHead>
                <TableHead>Amount</TableHead>
                <TableHead>Destination</TableHead>
                <TableHead>External Ref</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Requested</TableHead>
                <TableHead>Paid At</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {payoutsData.payouts.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={7}
                    className="py-10 text-center text-muted-foreground"
                  >
                    No payouts disbursed yet.
                  </TableCell>
                </TableRow>
              ) : (
                payoutsData.payouts.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell className="font-mono text-xs">
                      {p.payoutNumber}
                    </TableCell>
                    <TableCell className="font-semibold">
                      {formatCurrency(p.amount, p.currency)}
                    </TableCell>
                    <TableCell className="text-xs">
                      {p.destinationSummary ?? "—"}
                    </TableCell>
                    <TableCell className="font-mono text-xs">
                      {p.externalReference ?? "—"}
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={p.status} />
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {formatDateTime(p.requestedAt)}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {formatDateTime(p.paidAt)}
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
