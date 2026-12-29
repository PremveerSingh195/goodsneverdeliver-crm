import type { Metadata } from "next";
import { ROUTES } from "@/constants/routes";
import { requirePageSeller } from "@/lib/auth-guards";
import { sellerService } from "@/services/seller.service";
import { Breadcrumbs } from "@/components/common/breadcrumbs";
import { SellerProfileForm } from "@/components/forms/seller-profile-form";

export const metadata: Metadata = {
  title: "Seller Profile",
};

export const dynamic = "force-dynamic";

export default async function SellerProfilePage() {
  const access = await requirePageSeller();
  if (!access.allowed) return null;

  const data = await sellerService.getSellerProfileAndStore(
    access.context.seller.id
  );
  const p = data.profile;

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <Breadcrumbs
          items={[
            { label: "Seller", href: ROUTES.sellerDashboard },
            { label: "Profile" },
          ]}
        />
        <h1 className="text-2xl font-semibold tracking-tight">
          Business & Seller Profile
        </h1>
      </div>

      {p ? (
        <SellerProfileForm
          initialData={{
            contactName: p.contactName,
            contactEmail: p.contactEmail,
            contactPhone: p.contactPhone,
            businessName: p.businessName,
            businessType: p.businessType,
            businessRegistrationNumber: p.businessRegistrationNumber ?? "",
            taxId: p.taxId ?? "",
            addressLine1: p.addressLine1,
            addressLine2: p.addressLine2 ?? "",
            city: p.city,
            state: p.state,
            postalCode: p.postalCode,
            country: p.country,
          }}
        />
      ) : null}
    </div>
  );
}
