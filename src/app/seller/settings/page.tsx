import type { Metadata } from "next";
import { ROUTES } from "@/constants/routes";
import { requirePageSeller } from "@/lib/auth-guards";
import { sellerService } from "@/services/seller.service";
import { Breadcrumbs } from "@/components/common/breadcrumbs";
import { SellerBankSettingsForm } from "@/components/forms/seller-bank-form";

export const metadata: Metadata = {
  title: "Seller Settings",
};

export const dynamic = "force-dynamic";

export default async function SellerSettingsPage() {
  const access = await requirePageSeller();
  if (!access.allowed) return null;

  const data = await sellerService.getSellerProfileAndStore(
    access.context.seller.id
  );
  const p = data.profile;
  const schedule =
    p?.payoutSchedule === "BIWEEKLY" || p?.payoutSchedule === "MONTHLY"
      ? p.payoutSchedule
      : "WEEKLY";

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <Breadcrumbs
          items={[
            { label: "Seller", href: ROUTES.sellerDashboard },
            { label: "Settings" },
          ]}
        />
        <h1 className="text-2xl font-semibold tracking-tight">
          Payout & Security Settings
        </h1>
      </div>

      <SellerBankSettingsForm
        initialBank={{
          bankAccountHolder: p?.bankAccountHolder ?? "",
          bankName: p?.bankName ?? "",
          payoutSchedule: schedule,
        }}
        maskedAccountNumber={p?.maskedAccountNumber ?? null}
        maskedRoutingCode={p?.maskedRoutingCode ?? null}
      />
    </div>
  );
}
