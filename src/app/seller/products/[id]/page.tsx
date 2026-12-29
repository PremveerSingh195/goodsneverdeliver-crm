import type { Metadata } from "next";
import Link from "next/link";
import { Edit } from "lucide-react";
import { ROUTES } from "@/constants/routes";
import { requirePageSeller } from "@/lib/auth-guards";
import { formatCurrency } from "@/lib/money";
import { formatDateTime } from "@/lib/utils";
import { sellerProductService } from "@/services/product.service";
import { Breadcrumbs } from "@/components/common/breadcrumbs";
import { StatusBadge } from "@/components/common/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata: Metadata = {
  title: "Product Details",
};

export const dynamic = "force-dynamic";

export default async function SellerProductDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const access = await requirePageSeller();
  if (!access.allowed) return null;

  const { id } = await params;
  const product = await sellerProductService.getProductById(
    access.context.seller.id,
    id
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <Breadcrumbs
            items={[
              { label: "Seller", href: ROUTES.sellerDashboard },
              { label: "Products", href: ROUTES.sellerProducts },
              { label: product.sku },
            ]}
          />
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-semibold tracking-tight">
              {product.name}
            </h1>
            <StatusBadge status={product.status} />
          </div>
          <p className="text-sm text-muted-foreground font-mono">
            SKU: {product.sku} · Slug: {product.slug}
          </p>
        </div>

        <Button asChild>
          <Link href={ROUTES.sellerProductEdit(product.id)}>
            <Edit className="size-4" /> Edit / Publish
          </Link>
        </Button>
      </div>

      {product.rejectionReason ? (
        <div className="rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
          <strong>Moderation Rejection Reason:</strong>{" "}
          {product.rejectionReason}
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Catalog Details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-sm">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div>
                <p className="text-xs text-muted-foreground">Selling Price</p>
                <p className="font-semibold">{formatCurrency(product.price)}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Regular Price</p>
                <p className="font-semibold">
                  {product.compareAtPrice
                    ? formatCurrency(product.compareAtPrice)
                    : "—"}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Cost (Private)</p>
                <p className="font-semibold">
                  {product.costPrice ? formatCurrency(product.costPrice) : "—"}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Available Stock</p>
                <p className="font-semibold">
                  {product.availableQuantity} (Reserved:{" "}
                  {product.reservedQuantity})
                </p>
              </div>
            </div>

            <div>
              <p className="text-xs font-semibold uppercase text-muted-foreground mb-1">
                Description
              </p>
              <p className="text-muted-foreground whitespace-pre-line">
                {product.description}
              </p>
            </div>

            {product.images.length > 0 ? (
              <div className="flex flex-wrap gap-3">
                {product.images.map((img) => (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    key={img.id}
                    src={img.optimizedUrl || img.url}
                    alt={img.altText ?? product.name}
                    className="size-24 rounded-lg object-cover border border-border"
                  />
                ))}
              </div>
            ) : null}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Moderation & Status History</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5 text-xs">
            {product.approvalHistory.map((h) => (
              <div
                key={h.id}
                className="rounded-md border border-border p-2.5 space-y-1"
              >
                <div className="flex items-center justify-between">
                  <span className="font-semibold">
                    {h.fromStatus ?? "CREATED"} → {h.toStatus}
                  </span>
                  <span className="text-muted-foreground">
                    {formatDateTime(h.createdAt)}
                  </span>
                </div>
                {h.note ? <p>{h.note}</p> : null}
                {h.reason ? (
                  <p className="text-rose-700">Reason: {h.reason}</p>
                ) : null}
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
