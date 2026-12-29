import type { Metadata } from "next";
import { ROUTES } from "@/constants/routes";
import { requirePageSeller } from "@/lib/auth-guards";
import { sellerInventoryService } from "@/services/inventory.service";
import { Breadcrumbs } from "@/components/common/breadcrumbs";
import { SellerInventoryClient } from "@/components/products/seller-inventory-client";

export const metadata: Metadata = {
  title: "Inventory Management",
};

export const dynamic = "force-dynamic";

export default async function SellerInventoryPage() {
  const access = await requirePageSeller();
  if (!access.allowed) return null;

  const [inventoryData, movementData] = await Promise.all([
    sellerInventoryService.listInventory(access.context.seller.id, {
      stockState: "all",
      page: 1,
      limit: 50,
    }),
    sellerInventoryService.listMovements(access.context.seller.id, {
      page: 1,
      limit: 30,
    }),
  ]);

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <Breadcrumbs
          items={[
            { label: "Seller", href: ROUTES.sellerDashboard },
            { label: "Inventory" },
          ]}
        />
        <h1 className="text-2xl font-semibold tracking-tight">
          Inventory Management
        </h1>
        <p className="text-sm text-muted-foreground">
          Track live, reserved, and sold stock with atomic concurrency-safe
          adjustments and full movement audit history.
        </p>
      </div>

      <SellerInventoryClient
        initialItems={inventoryData.items}
        initialMovements={movementData.movements}
        summary={inventoryData.summary}
      />
    </div>
  );
}
