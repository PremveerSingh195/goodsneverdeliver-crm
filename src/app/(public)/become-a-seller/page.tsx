import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { ROUTES } from "@/constants/routes";
import { getServerAuthContext } from "@/lib/auth-guards";
import { prisma } from "@/lib/prisma";
import { Button } from "@/components/ui/button";
import { SellerApplicationForm } from "@/components/forms/seller-application-form";

export const metadata: Metadata = {
  title: "Become a Seller",
};

export const dynamic = "force-dynamic";

export default async function BecomeASellerPage() {
  const [user, settings] = await Promise.all([
    getServerAuthContext(),
    prisma.platformSettings.findUnique({ where: { id: "default" } }),
  ]);

  return (
    <div className="min-h-screen bg-background py-10 px-4 sm:px-6">
      <div className="mx-auto max-w-4xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <Link
              href={ROUTES.home}
              className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground"
            >
              <ArrowLeft className="size-3.5" />
              Back to CRM Home
            </Link>
            <h1 className="text-2xl font-semibold tracking-tight">
              Seller Onboarding Application
            </h1>
            <p className="text-sm text-muted-foreground">
              Every seller account is manually reviewed by our platform team
              before dashboard access is enabled.
            </p>
          </div>
          <Button variant="outline" size="sm" asChild>
            <Link href={ROUTES.applicationStatus}>Check Status</Link>
          </Button>
        </div>

        <SellerApplicationForm
          defaultUser={
            user
              ? {
                  id: user.id,
                  name: user.name,
                  email: user.email,
                  phone: user.phone,
                }
              : null
          }
          requireTaxId={settings?.requireTaxIdForApplication ?? false}
          requireDocs={settings?.requireVerificationDocs ?? true}
        />
      </div>
    </div>
  );
}
