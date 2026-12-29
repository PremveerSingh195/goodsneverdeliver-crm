import type { Metadata } from "next";
import { ROUTES } from "@/constants/routes";
import { requirePageSeller } from "@/lib/auth-guards";
import { prisma } from "@/lib/prisma";
import { sellerProductService } from "@/services/product.service";
import { Breadcrumbs } from "@/components/common/breadcrumbs";
import { ProductForm } from "@/components/products/product-form";

export const metadata: Metadata = {
  title: "Edit Product",
};

export const dynamic = "force-dynamic";

export default async function EditSellerProductPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const access = await requirePageSeller();
  if (!access.allowed) return null;

  const { id } = await params;
  const [product, taxonomy, settings] = await Promise.all([
    sellerProductService.getProductById(access.context.seller.id, id),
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
            { label: product.name, href: ROUTES.sellerProductDetail(product.id) },
            { label: "Edit" },
          ]}
        />
        <h1 className="text-2xl font-semibold tracking-tight">
          Edit {product.name}
        </h1>
      </div>

      <ProductForm
        mode="edit"
        categories={taxonomy.categories}
        brands={taxonomy.brands}
        requireModeration={settings?.requireProductModeration ?? true}
        initialProduct={{
          id: product.id,
          name: product.name,
          description: product.description,
          shortDescription: product.shortDescription,
          sku: product.sku,
          categoryId: product.category.id,
          brandId: product.brand?.id ?? null,
          tags: product.tags,
          price: product.price,
          compareAtPrice: product.compareAtPrice,
          costPrice: product.costPrice,
          stockQuantity: product.stockQuantity,
          lowStockThreshold: product.lowStockThreshold,
          status: product.status,
          seoTitle: product.seoTitle,
          seoDescription: product.seoDescription,
          shippingInfo:
            (product.shippingInfo as Record<string, unknown> | null) ?? null,
          images: product.images.map((i) => ({
            url: i.url,
            optimizedUrl: i.optimizedUrl,
            publicId: i.publicId,
            altText: i.altText,
            sortOrder: i.sortOrder,
            isPrimary: i.isPrimary,
            variantId: i.variantId,
          })),
          attributes: product.attributes.map((a) => ({
            name: a.name,
            value: a.value,
            sortOrder: a.sortOrder,
          })),
          variants: product.variants.map((v) => ({
            id: v.id,
            sku: v.sku,
            name: v.name,
            color: v.color,
            size: v.size,
            price: v.price,
            compareAtPrice: v.compareAtPrice,
            stockQuantity: v.stockQuantity,
            lowStockThreshold: v.lowStockThreshold,
            imageUrl: v.imageUrl,
            imagePublicId: v.imagePublicId,
            isActive: v.isActive,
          })),
        }}
      />
    </div>
  );
}
