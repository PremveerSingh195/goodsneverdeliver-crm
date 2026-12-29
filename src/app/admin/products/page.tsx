import type { Metadata } from "next";
import { ROUTES } from "@/constants/routes";
import { adminService } from "@/services/admin.service";
import { Breadcrumbs } from "@/components/common/breadcrumbs";
import { AdminProductsClient } from "@/components/admin/admin-products-client";

export const metadata: Metadata = {
  title: "Admin Product Moderation",
};

export const dynamic = "force-dynamic";

export default async function AdminProductsPage() {
  const data = await adminService.listAllProducts({
    page: 1,
    limit: 50,
  });

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <Breadcrumbs
          items={[
            { label: "Admin", href: ROUTES.adminDashboard },
            { label: "Products" },
          ]}
        />
        <h1 className="text-2xl font-semibold tracking-tight">
          Marketplace Product Moderation
        </h1>
        <p className="text-sm text-muted-foreground">
          Review seller submissions, approve compliant products, reject policy
          violations, or unpublish listings.
        </p>
      </div>

      <AdminProductsClient initialProducts={data.products} />
    </div>
  );
}
