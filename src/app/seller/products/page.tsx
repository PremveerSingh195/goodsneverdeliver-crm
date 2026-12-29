import type { Metadata } from "next";
import { ROUTES } from "@/constants/routes";
import { requirePageSeller } from "@/lib/auth-guards";
import { sellerProductService } from "@/services/product.service";
import { Breadcrumbs } from "@/components/common/breadcrumbs";
import { SellerProductsClient } from "@/components/products/seller-products-client";

export const metadata: Metadata = {
  title: "Seller Products",
};

export const dynamic = "force-dynamic";

export default async function SellerProductsPage() {
  const access = await requirePageSeller();
  if (!access.allowed) return null;

  const [listData, taxonomy] = await Promise.all([
    sellerProductService.listProducts(access.context.seller.id, {
      sort: "newest",
      page: 1,
      limit: 50,
    }),
    sellerProductService.listTaxonomy(),
  ]);

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <Breadcrumbs
          items={[
            { label: "Seller", href: ROUTES.sellerDashboard },
            { label: "Products" },
          ]}
        />
        <h1 className="text-2xl font-semibold tracking-tight">Product Catalog</h1>
        <p className="text-sm text-muted-foreground">
          Create drafts, submit listings for platform approval, and publish
          approved products to the storefront.
        </p>
      </div>

      <SellerProductsClient
        initialProducts={listData.products}
        categories={taxonomy.categories}
      />
    </div>
  );
}
