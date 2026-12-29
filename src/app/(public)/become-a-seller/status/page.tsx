import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { ROUTES } from "@/constants/routes";
import { getServerAuthContext } from "@/lib/auth-guards";
import { applicationService } from "@/services/application.service";
import { formatDateTime } from "@/lib/utils";
import { StatusBadge } from "@/components/common/status-badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";

export const metadata: Metadata = {
  title: "Application Status",
};

export const dynamic = "force-dynamic";

export default async function ApplicationStatusPage({
  searchParams,
}: {
  searchParams: Promise<{ applicationNumber?: string; email?: string }>;
}) {
  const sp = await searchParams;
  const user = await getServerAuthContext();

  let lookupResult: Awaited<
    ReturnType<typeof applicationService.lookupApplicationStatus>
  > | null = null;
  let lookupError: string | null = null;

  if (sp.applicationNumber && sp.email) {
    try {
      lookupResult = await applicationService.lookupApplicationStatus(
        sp.applicationNumber,
        sp.email
      );
    } catch (err) {
      lookupError =
        err instanceof Error ? err.message : "Application not found";
    }
  }

  const myApps = user
    ? await applicationService.listApplicationsForUser(user.id, user.email)
    : [];

  return (
    <div className="min-h-screen bg-background py-10 px-4 sm:px-6">
      <div className="mx-auto max-w-3xl space-y-6">
        <div className="flex items-center justify-between gap-3">
          <div className="space-y-1">
            <Link
              href={ROUTES.home}
              className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground"
            >
              <ArrowLeft className="size-3.5" />
              Back to CRM Home
            </Link>
            <h1 className="text-2xl font-semibold tracking-tight">
              Seller Application Status
            </h1>
            <p className="text-sm text-muted-foreground">
              Track review progress for your submitted marketplace application.
            </p>
          </div>
          <Button variant="outline" size="sm" asChild>
            <Link href={ROUTES.becomeASeller}>New Application</Link>
          </Button>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Look up application</CardTitle>
            <CardDescription>
              Enter your reference number and email address from your
              confirmation email.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form method="GET" className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="space-y-1">
                <Label htmlFor="appNum">Reference Number</Label>
                <Input
                  id="appNum"
                  name="applicationNumber"
                  defaultValue={sp.applicationNumber ?? ""}
                  placeholder="APP-20261218-XXXXXX"
                  required
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="appEmail">Email Address</Label>
                <Input
                  id="appEmail"
                  name="email"
                  type="email"
                  defaultValue={sp.email ?? user?.email ?? ""}
                  placeholder="you@company.com"
                  required
                />
              </div>
              <div className="flex items-end">
                <Button type="submit" className="w-full">
                  Check Status
                </Button>
              </div>
            </form>

            {lookupError ? (
              <p className="mt-4 text-sm text-destructive">{lookupError}</p>
            ) : null}

            {lookupResult ? (
              <div className="mt-5 rounded-lg border border-border bg-muted/20 p-4 space-y-2 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono font-semibold">
                    {lookupResult.applicationNumber}
                  </span>
                  <StatusBadge status={lookupResult.status} />
                </div>
                <p>
                  <strong>{lookupResult.storeName}</strong> (
                  {lookupResult.businessName})
                </p>
                <p className="text-xs text-muted-foreground">
                  Submitted {formatDateTime(lookupResult.createdAt)}
                  {lookupResult.reviewedAt
                    ? ` · Reviewed ${formatDateTime(lookupResult.reviewedAt)}`
                    : ""}
                </p>
                {lookupResult.status === "REJECTED" &&
                lookupResult.rejectionReason ? (
                  <p className="rounded-md bg-rose-50 p-2.5 text-xs text-rose-800 border border-rose-200">
                    <strong>Rejection Reason:</strong>{" "}
                    {lookupResult.rejectionReason}
                  </p>
                ) : null}
                {lookupResult.status === "APPROVED" ? (
                  <div className="pt-1">
                    <Button size="sm" asChild>
                      <Link href={ROUTES.sellerDashboard}>
                        Go to Seller Dashboard
                      </Link>
                    </Button>
                  </div>
                ) : null}
              </div>
            ) : null}
          </CardContent>
        </Card>

        {myApps.length > 0 ? (
          <Card>
            <CardHeader>
              <CardTitle>Your Account Applications</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {myApps.map((app) => (
                <div
                  key={app.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border p-3 text-sm"
                >
                  <div>
                    <p className="font-medium">
                      {app.storeName}{" "}
                      <span className="font-mono text-xs text-muted-foreground">
                        ({app.applicationNumber})
                      </span>
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {app.businessName} · Submitted {formatDateTime(app.createdAt)}
                    </p>
                    {app.status === "REJECTED" && app.rejectionReason ? (
                      <p className="mt-1 text-xs text-rose-700">
                        Reason: {app.rejectionReason}
                      </p>
                    ) : null}
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={app.status} />
                    {app.status === "APPROVED" ? (
                      <Button size="sm" asChild>
                        <Link href={ROUTES.sellerDashboard}>Open CRM</Link>
                      </Button>
                    ) : null}
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        ) : null}
      </div>
    </div>
  );
}
