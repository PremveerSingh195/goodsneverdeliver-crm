import type { Metadata } from "next";
import { ROUTES } from "@/constants/routes";
import { returnRefundService } from "@/services/return-refund.service";
import { Breadcrumbs } from "@/components/common/breadcrumbs";
import { AdminRefundsClient } from "@/components/admin/admin-refunds-client";

export const metadata: Metadata = {
  title: "Admin Refund Processing",
};

export const dynamic = "force-dynamic";

export default async function AdminRefundsPage() {
  const data = await returnRefundService.listRefundRequests({
    page: 1,
    limit: 50,
  });

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <Breadcrumbs
          items={[
            { label: "Admin", href: ROUTES.adminDashboard },
            { label: "Refunds" },
          ]}
        />
        <h1 className="text-2xl font-semibold tracking-tight">
          Refund Monitoring & Razorpay Execution
        </h1>
        <p className="text-sm text-muted-foreground">
          Monitor refund requests, inspect seller responses, and trigger real
          Razorpay refunds with verified gateway results.
        </p>
      </div>

      <AdminRefundsClient initialRefunds={data.refunds} />
    </div>
  );
}
