import type { Metadata } from "next";
import { ROUTES } from "@/constants/routes";
import { adminService } from "@/services/admin.service";
import { Breadcrumbs } from "@/components/common/breadcrumbs";
import { AdminSettingsClient } from "@/components/admin/admin-settings-client";

export const metadata: Metadata = {
  title: "Platform Admin Settings",
};

export const dynamic = "force-dynamic";

export default async function AdminSettingsPage() {
  const settings = await adminService.getPlatformSettings();

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <Breadcrumbs
          items={[
            { label: "Admin", href: ROUTES.adminDashboard },
            { label: "Settings" },
          ]}
        />
        <h1 className="text-2xl font-semibold tracking-tight">
          Platform Governance Settings
        </h1>
        <p className="text-sm text-muted-foreground">
          Configure global marketplace commission rates, onboarding
          requirements, moderation gates, and seller permissions.
        </p>
      </div>

      <AdminSettingsClient
        initialSettings={{
          defaultCommissionPct: settings.defaultCommissionPct,
          requireProductModeration: settings.requireProductModeration,
          requireTaxIdForApplication: settings.requireTaxIdForApplication,
          requireVerificationDocs: settings.requireVerificationDocs,
          allowSellerDirectReturnDecision:
            settings.allowSellerDirectReturnDecision,
          allowSellerDirectCancelRequest:
            settings.allowSellerDirectCancelRequest,
          returnWindowDays: settings.returnWindowDays,
          refundProcessingDays: settings.refundProcessingDays,
          sellerEmailNotificationsEnabled:
            settings.sellerEmailNotificationsEnabled,
          sellerLowStockNotifications: settings.sellerLowStockNotifications,
        }}
      />
    </div>
  );
}
