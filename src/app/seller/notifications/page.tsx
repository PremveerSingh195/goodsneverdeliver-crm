import type { Metadata } from "next";
import { ROUTES } from "@/constants/routes";
import { requirePageSeller } from "@/lib/auth-guards";
import { sellerService } from "@/services/seller.service";
import { Breadcrumbs } from "@/components/common/breadcrumbs";
import { SellerNotificationsClient } from "@/components/seller/seller-notifications-client";

export const metadata: Metadata = {
  title: "Notifications",
};

export const dynamic = "force-dynamic";

export default async function SellerNotificationsPage() {
  const access = await requirePageSeller();
  if (!access.allowed) return null;

  const data = await sellerService.listNotifications(access.context.seller.id, {
    page: 1,
    limit: 50,
  });

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <Breadcrumbs
          items={[
            { label: "Seller", href: ROUTES.sellerDashboard },
            { label: "Notifications" },
          ]}
        />
        <h1 className="text-2xl font-semibold tracking-tight">
          Notification Center
        </h1>
      </div>

      <SellerNotificationsClient
        initialNotifications={data.notifications}
        unreadCount={data.unreadCount}
      />
    </div>
  );
}
