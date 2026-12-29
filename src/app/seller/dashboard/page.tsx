import type { Metadata } from "next";
import { requirePageSeller } from "@/lib/auth-guards";
import { sellerService } from "@/services/seller.service";
import { Breadcrumbs } from "@/components/common/breadcrumbs";
import { SellerDashboardClient } from "@/components/dashboard/seller-dashboard-client";

export const metadata: Metadata = {
  title: "Seller Dashboard",
};

export const dynamic = "force-dynamic";

export default async function SellerDashboardPage() {
  const access = await requirePageSeller();
  if (!access.allowed) return null;

  const initialData = await sellerService.getDashboardData({
    sellerId: access.context.seller.id,
    range: "30d",
  });

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <Breadcrumbs items={[{ label: "Seller" }, { label: "Dashboard" }]} />
        <h1 className="text-2xl font-semibold tracking-tight">
          Business Overview
        </h1>
        <p className="text-sm text-muted-foreground">
          Real-time sales, fulfillment, inventory, and earnings analytics for{" "}
          <strong>
            {access.context.seller.store?.storeName ??
              access.context.seller.sellerCode}
          </strong>
          .
        </p>
      </div>

      <SellerDashboardClient initialData={initialData} />
    </div>
  );
}
