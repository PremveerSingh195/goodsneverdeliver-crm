import type { Metadata } from "next";
import { ROUTES } from "@/constants/routes";
import { requirePageSeller } from "@/lib/auth-guards";
import { sellerService } from "@/services/seller.service";
import { Breadcrumbs } from "@/components/common/breadcrumbs";
import { SellerStoreForm } from "@/components/forms/seller-store-form";

export const metadata: Metadata = {
  title: "Store Management",
};

export const dynamic = "force-dynamic";

export default async function SellerStorePage() {
  const access = await requirePageSeller();
  if (!access.allowed) return null;

  const data = await sellerService.getSellerProfileAndStore(
    access.context.seller.id
  );
  const s = data.store;
  const social = (s?.socialLinks as Record<string, string> | null) ?? {};

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <Breadcrumbs
          items={[
            { label: "Seller", href: ROUTES.sellerDashboard },
            { label: "Store" },
          ]}
        />
        <h1 className="text-2xl font-semibold tracking-tight">
          Storefront Management
        </h1>
        <p className="text-sm text-muted-foreground">
          Customize your public storefront presence without duplicating the main
          storefront.
        </p>
      </div>

      {s ? (
        <SellerStoreForm
          initialStore={{
            storeName: s.storeName,
            storeSlug: s.storeSlug,
            description: s.description ?? "",
            logoUrl: s.logoUrl ?? null,
            logoPublicId: s.logoPublicId ?? null,
            bannerUrl: s.bannerUrl ?? null,
            bannerPublicId: s.bannerPublicId ?? null,
            supportEmail: s.supportEmail ?? null,
            supportPhone: s.supportPhone ?? "",
            returnPolicy: s.returnPolicy ?? "",
            shippingPolicy: s.shippingPolicy ?? "",
            socialLinks: {
              website: social.website ?? "",
              instagram: social.instagram ?? "",
              twitter: social.twitter ?? "",
              facebook: social.facebook ?? "",
            },
          }}
        />
      ) : null}
    </div>
  );
}
