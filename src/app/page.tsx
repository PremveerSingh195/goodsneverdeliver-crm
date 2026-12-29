import Link from "next/link";
import { ArrowRight, CheckCircle2, ShieldCheck, Store } from "lucide-react";
import { ROUTES } from "@/constants/routes";
import { getServerAuthContext } from "@/lib/auth-guards";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export const dynamic = "force-dynamic";

export default async function CrmHomePage() {
  const user = await getServerAuthContext();

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <Store className="size-4" />
            </div>
            <div>
              <span className="text-sm font-semibold tracking-tight">
                MerchantOps CRM
              </span>
              <span className="ml-2 rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                Seller & Admin Portal
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <Button variant="ghost" size="sm" asChild>
              <Link href={ROUTES.applicationStatus}>Application Status</Link>
            </Button>
            <Button variant="outline" size="sm" asChild>
              <Link href={ROUTES.becomeASeller}>Become a Seller</Link>
            </Button>
            {user ? (
              <Button size="sm" asChild>
                <Link
                  href={
                    user.role === "ADMIN"
                      ? ROUTES.adminDashboard
                      : user.role === "SELLER"
                        ? ROUTES.sellerDashboard
                        : ROUTES.applicationStatus
                  }
                >
                  Open Portal
                  <ArrowRight className="size-3.5" />
                </Link>
              </Button>
            ) : (
              <Button size="sm" asChild>
                <Link href={ROUTES.login}>Sign In</Link>
              </Button>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1 mx-auto max-w-6xl w-full px-4 sm:px-6 py-14 space-y-12">
        <section className="max-w-3xl space-y-5">
          <p className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1 text-xs font-medium text-muted-foreground">
            <ShieldCheck className="size-3.5 text-emerald-600" />
            Manually verified multi-vendor operations hub
          </p>
          <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-foreground">
            Manage catalog, inventory, fulfillment, returns, and seller payouts in one workspace.
          </h1>
          <p className="text-base text-muted-foreground leading-relaxed">
            Built directly atop the marketplace database, Better Auth identity,
            Razorpay refund pipeline, and Amazon S3 media storage. Every
            seller application is manually vetted before dashboard access is granted.
          </p>

          <div className="flex flex-wrap gap-3 pt-2">
            <Button size="lg" asChild>
              <Link href={ROUTES.becomeASeller}>
                Apply to Become a Seller
                <ArrowRight className="size-4" />
              </Link>
            </Button>
            <Button size="lg" variant="outline" asChild>
              <Link href={ROUTES.login}>Sign In to Existing Account</Link>
            </Button>
          </div>
        </section>

        <section className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {[
            {
              title: "Manual Seller Verification",
              desc: "Applicants submit business, tax, and verification documents. Platform administrators review and approve every account.",
            },
            {
              title: "Strict Multi-Vendor Isolation",
              desc: "Sellers see only their own products, inventory movements, sub-orders, returns, refunds, and financial settlements.",
            },
            {
              title: "Real Payment & Catalog Sync",
              desc: "Published products reflect on the storefront catalog and refunds execute directly through Razorpay verification.",
            },
          ].map((item) => (
            <Card key={item.title}>
              <CardContent className="p-6 space-y-2">
                <CheckCircle2 className="size-5 text-emerald-600" />
                <h2 className="text-sm font-semibold">{item.title}</h2>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  {item.desc}
                </p>
              </CardContent>
            </Card>
          ))}
        </section>
      </main>
    </div>
  );
}
