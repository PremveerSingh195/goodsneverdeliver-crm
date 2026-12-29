import type { Metadata } from "next";
import { ROUTES } from "@/constants/routes";
import { returnRefundService } from "@/services/return-refund.service";
import { Breadcrumbs } from "@/components/common/breadcrumbs";
import { AdminReturnsClient } from "@/components/admin/admin-returns-client";

export const metadata: Metadata = {
  title: "Admin Return Governance",
};

export const dynamic = "force-dynamic";

export default async function AdminReturnsPage() {
  const data = await returnRefundService.listReturns({ page: 1, limit: 50 });

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <Breadcrumbs
          items={[
            { label: "Admin", href: ROUTES.adminDashboard },
            { label: "Returns" },
          ]}
        />
        <h1 className="text-2xl font-semibold tracking-tight">
          Return Requests & Policy Overrides
        </h1>
        <p className="text-sm text-muted-foreground">
          Inspect customer evidence and override seller return decisions when
          required by marketplace protection policies.
        </p>
      </div>

      <AdminReturnsClient initialReturns={data.returns} />
    </div>
  );
}
