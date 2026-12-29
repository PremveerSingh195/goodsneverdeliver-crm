import type { Metadata } from "next";
import Link from "next/link";
import { ROUTES } from "@/constants/routes";
import { requirePageSeller } from "@/lib/auth-guards";
import { formatCurrency } from "@/lib/money";
import { sellerEarningsService } from "@/services/earnings.service";
import { Breadcrumbs } from "@/components/common/breadcrumbs";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata: Metadata = {
  title: "Seller Earnings",
};

export const dynamic = "force-dynamic";

export default async function SellerEarningsPage() {
  const access = await requirePageSeller();
  if (!access.allowed) return null;

  const data = await sellerEarningsService.getEarningsSummary(
    access.context.seller.id
  );
  const s = data.summary;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <Breadcrumbs
            items={[
              { label: "Seller", href: ROUTES.sellerDashboard },
              { label: "Earnings" },
            ]}
          />
          <h1 className="text-2xl font-semibold tracking-tight">
            Earnings & Balance Overview
          </h1>
          <p className="text-sm text-muted-foreground">
            Effective platform commission rate:{" "}
            <strong>{s.effectiveCommissionPct}%</strong>
          </p>
        </div>

        <div className="flex gap-2">
          <Button variant="outline" size="sm" asChild>
            <Link href={ROUTES.sellerTransactions}>View Transactions</Link>
          </Button>
          <Button size="sm" asChild>
            <Link href={ROUTES.sellerPayouts}>Payouts</Link>
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="p-5">
            <p className="text-xs text-muted-foreground">Total Gross Sales</p>
            <p className="text-2xl font-semibold mt-1">
              {formatCurrency(s.totalGrossSales)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-xs text-muted-foreground">Platform Commission</p>
            <p className="text-2xl font-semibold mt-1 text-amber-700">
              -{formatCurrency(s.platformCommission)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-xs text-muted-foreground">Refund Deductions</p>
            <p className="text-2xl font-semibold mt-1 text-rose-700">
              -{formatCurrency(s.refundDeductions)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-xs text-muted-foreground">Net Earnings</p>
            <p className="text-2xl font-semibold mt-1 text-emerald-700">
              {formatCurrency(s.netEarnings)}
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-semibold">
              Pending Balance
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-semibold">
              {formatCurrency(s.pendingBalance)}
            </p>
            <p className="text-xs text-muted-foreground mt-1">
              Unsettled orders awaiting delivery completion.
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-semibold">
              Available Balance
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-semibold text-emerald-700">
              {formatCurrency(s.availableBalance)}
            </p>
            <p className="text-xs text-muted-foreground mt-1">
              Cleared funds eligible for scheduled payout.
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-semibold">Paid Balance</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-semibold">
              {formatCurrency(s.paidBalance)}
            </p>
            <p className="text-xs text-muted-foreground mt-1">
              Total settled disbursements.
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-sm font-semibold">
            Settlement Bank Account
          </CardTitle>
          <Button variant="outline" size="sm" asChild>
            <Link href={ROUTES.sellerSettings}>Update Bank Info</Link>
          </Button>
        </CardHeader>
        <CardContent className="text-sm">
          {data.payoutAccount?.maskedAccountNumber ? (
            <div className="space-y-1">
              <p>
                <strong>{data.payoutAccount.bankName}</strong> —{" "}
                {data.payoutAccount.bankAccountHolder}
              </p>
              <p className="font-mono text-xs text-muted-foreground">
                Account: {data.payoutAccount.maskedAccountNumber} · Schedule:{" "}
                {data.payoutAccount.payoutSchedule}
              </p>
            </div>
          ) : (
            <p className="text-muted-foreground text-xs">
              No bank account configured yet. Add encrypted payout details in
              Seller Settings.
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
