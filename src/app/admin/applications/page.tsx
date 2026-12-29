import type { Metadata } from "next";
import { applicationService } from "@/services/application.service";
import { Breadcrumbs } from "@/components/common/breadcrumbs";
import { AdminApplicationsClient } from "@/components/admin/admin-applications-client";

export const metadata: Metadata = {
  title: "Seller Applications",
};

export const dynamic = "force-dynamic";

export default async function AdminApplicationsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; search?: string }>;
}) {
  const sp = await searchParams;
  const status =
    sp.status &&
    ["PENDING", "UNDER_REVIEW", "APPROVED", "REJECTED"].includes(sp.status)
      ? (sp.status as "PENDING" | "UNDER_REVIEW" | "APPROVED" | "REJECTED")
      : undefined;

  const data = await applicationService.adminListApplications({
    status,
    search: sp.search,
    page: 1,
    limit: 50,
  });

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <Breadcrumbs
          items={[
            { label: "Admin", href: "/admin/dashboard" },
            { label: "Seller Applications" },
          ]}
        />
        <h1 className="text-2xl font-semibold tracking-tight">
          Seller Applications
        </h1>
        <p className="text-sm text-muted-foreground">
          Review onboarding requests, inspect uploaded verification documents,
          and approve or reject seller access.
        </p>
      </div>

      <AdminApplicationsClient
        initialApplications={data.applications}
        initialStatus={status ?? ""}
        initialSearch={sp.search ?? ""}
      />
    </div>
  );
}
