import type { Metadata } from "next";
import { ExternalLink } from "lucide-react";
import { ROUTES } from "@/constants/routes";
import { requirePageSeller } from "@/lib/auth-guards";
import { prisma } from "@/lib/prisma";
import { formatDateTime } from "@/lib/utils";
import { returnRefundService } from "@/services/return-refund.service";
import { Breadcrumbs } from "@/components/common/breadcrumbs";
import { StatusBadge } from "@/components/common/status-badge";
import { SellerReturnActions } from "@/components/orders/seller-return-actions";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata: Metadata = {
  title: "Return Details",
};

export const dynamic = "force-dynamic";

export default async function SellerReturnDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const access = await requirePageSeller();
  if (!access.allowed) return null;

  const { id } = await params;
  const [ret, settings] = await Promise.all([
    returnRefundService.getReturnDetail(id, access.context.seller.id),
    prisma.platformSettings.findUnique({ where: { id: "default" } }),
  ]);

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <Breadcrumbs
          items={[
            { label: "Seller", href: ROUTES.sellerDashboard },
            { label: "Returns", href: ROUTES.sellerReturns },
            { label: ret.returnNumber },
          ]}
        />
        <div className="flex items-center gap-2.5">
          <h1 className="text-2xl font-semibold tracking-tight">
            {ret.returnNumber}
          </h1>
          <StatusBadge status={ret.status} />
        </div>
        <p className="text-sm text-muted-foreground">
          Order {ret.order.orderNumber} · {ret.product.name} (Qty: {ret.quantity})
        </p>
      </div>

      {ret.isAdminOverride && ret.adminOverrideNote ? (
        <div className="rounded-lg border border-sky-200 bg-sky-50 p-4 text-xs text-sky-900">
          <strong>Platform Admin Override Note:</strong> {ret.adminOverrideNote}
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-semibold">
              Return Reason & Evidence
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <p>
              <strong>Customer:</strong> {ret.customer.name}
            </p>
            <p>
              <strong>Reason:</strong> {ret.reason}
            </p>
            {ret.description ? (
              <p className="text-xs text-muted-foreground">{ret.description}</p>
            ) : null}
            <div className="space-y-1.5 pt-2">
              <p className="text-xs font-semibold uppercase text-muted-foreground">
                Uploaded Evidence ({ret.evidenceUrls.length})
              </p>
              {ret.evidenceUrls.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  No evidence files attached.
                </p>
              ) : (
                ret.evidenceUrls.map((url) => (
                  <a
                    key={url}
                    href={url}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-1.5 text-xs text-primary hover:underline"
                  >
                    View attachment <ExternalLink className="size-3" />
                  </a>
                ))
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-semibold">
              Comments & Timeline
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5 text-xs">
            {ret.comments.length === 0 ? (
              <p className="text-muted-foreground">No comments recorded yet.</p>
            ) : (
              ret.comments.map((c) => (
                <div
                  key={c.id}
                  className="rounded border border-border p-2.5 space-y-1"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold">
                      {c.author?.name ?? "System"} ({c.authorRole})
                    </span>
                    <span className="text-muted-foreground">
                      {formatDateTime(c.createdAt)}
                    </span>
                  </div>
                  <p>{c.comment}</p>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      <SellerReturnActions
        returnId={ret.id}
        currentStatus={ret.status}
        allowDirectDecision={settings?.allowSellerDirectReturnDecision ?? true}
        alreadyRestocked={ret.restocked}
      />
    </div>
  );
}
