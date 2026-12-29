import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { ROUTES } from "@/constants/routes";
import { requirePageSeller } from "@/lib/auth-guards";
import { CrmShell } from "@/components/layout/crm-shell";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const dynamic = "force-dynamic";

export default async function SellerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const access = await requirePageSeller();

  if (!access.allowed) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <Card className="max-w-lg w-full">
          <CardHeader>
            <div className="flex items-center gap-2.5 text-amber-700">
              <ShieldAlert className="size-5" />
              <CardTitle>
                {access.reason === "BANNED"
                  ? "Seller Access Revoked"
                  : access.reason === "SUSPENDED"
                    ? "Seller Account Suspended"
                    : access.reason === "PENDING"
                      ? "Seller Account Pending Approval"
                      : "Seller Dashboard Restricted"}
              </CardTitle>
            </div>
          </CardHeader>
          <CardContent className="space-y-4 text-sm text-muted-foreground">
            <p>{access.details}</p>
            <div className="flex flex-wrap gap-2.5">
              {access.user.role === "ADMIN" ? (
                <Button asChild>
                  <Link href={ROUTES.adminDashboard}>Go to Admin Console</Link>
                </Button>
              ) : (
                <>
                  <Button asChild>
                    <Link href={ROUTES.applicationStatus}>
                      Check Application Status
                    </Link>
                  </Button>
                  <Button variant="outline" asChild>
                    <Link href={ROUTES.becomeASeller}>Apply as Seller</Link>
                  </Button>
                </>
              )}
              <Button variant="ghost" asChild>
                <Link href={ROUTES.home}>CRM Home</Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <CrmShell
      mode="seller"
      user={{
        name: access.context.user.name,
        email: access.context.user.email,
        role: access.context.user.role,
      }}
      storeName={access.context.seller.store?.storeName}
      storeSlug={access.context.seller.store?.storeSlug}
      sellerCode={access.context.seller.sellerCode}
    >
      {children}
    </CrmShell>
  );
}
