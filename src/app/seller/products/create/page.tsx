import type { Metadata } from "next";
import { ROUTES } from "@/constants/routes";
import { requirePageSeller } from "@/lib/auth-guards";
import { prisma } from "@/lib/prisma";
import { sellerProductService } from "@/services/product.service";
import { Breadcrumbs } from "@/components/common/breadcrumbs";
import { ProductForm } from "@/components/products/product-form";

export const metadata: Metadata = {
  title: "Create Product",
};

export const dynamic = "force-dynamic";

export default async function CreateProductPage() {
  const access = await requirePageSeller();
  if (!access.allowed) return null;

  const [taxonomy, settings] = await Promise.all([
    sellerProductService.listTaxonomy(),
    prisma.platformSettings.findUnique({ where: { id: "default" } }),
  ]);

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <Breadcrumbs
          items={[
            { label: "Seller", href: ROUTES.sellerDashboard },
            { label: "Products", href: ROUTES.sellerProducts },
            { label: "Create" },
          ]}
        />
        <h1 className="text-2xl font-semibold tracking-tight">
          Create New Product
        </h1>
        <p className="text-sm text-muted-foreground">
          Configure pricing, variants, Amazon S3 product imagery, shipping details, and
          submit for moderation.
        </p>
      </div>

      <ProductForm
        mode="create"
        categories={taxonomy.categories}
        brands={taxonomy.brands}
        requireModeration={settings?.requireProductModeration ?? true}
      />
    </div>
  );
}
