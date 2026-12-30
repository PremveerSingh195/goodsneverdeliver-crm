import type { Metadata } from "next";
import { ExternalLink } from "lucide-react";
import { ROUTES } from "@/constants/routes";
import { decimalToNumber, formatCurrency } from "@/lib/money";
import { formatDateTime } from "@/lib/utils";
import { adminService } from "@/services/admin.service";
import { Breadcrumbs } from "@/components/common/breadcrumbs";
import { StatusBadge } from "@/components/common/status-badge";
import { AdminSellerActions } from "@/components/admin/admin-seller-actions";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export const metadata: Metadata = {
  title: "Seller Details",
};

export const dynamic = "force-dynamic";

export default async function AdminSellerDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const seller = await adminService.getSellerDetail(id);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <Breadcrumbs
            items={[
              { label: "Admin", href: ROUTES.adminDashboard },
              { label: "Sellers", href: ROUTES.adminSellers },
              { label: seller.sellerCode },
            ]}
          />
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-semibold tracking-tight">
              {seller.store?.storeName ?? seller.user.name}
            </h1>
            <StatusBadge status={seller.status} />
            <StatusBadge status={seller.verificationStatus} />
          </div>
          <p className="text-sm text-muted-foreground">
            {seller.sellerCode} · Owner: {seller.user.name} ({seller.user.email})
          </p>
        </div>

        <AdminSellerActions
          sellerId={seller.id}
          currentStatus={seller.status}
          currentCommissionOverride={
            seller.commissionRateOverride
              ? decimalToNumber(seller.commissionRateOverride)
              : null
          }
        />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Gross Sales</p>
            <p className="text-xl font-semibold">
              {formatCurrency(seller.financialSummary.grossSales)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Platform Commission</p>
            <p className="text-xl font-semibold">
              {formatCurrency(seller.financialSummary.commission)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Refund Deductions</p>
            <p className="text-xl font-semibold">
              {formatCurrency(seller.financialSummary.refundDeductions)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Net Earnings</p>
            <p className="text-xl font-semibold text-emerald-700">
              {formatCurrency(seller.financialSummary.netEarnings)}
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Business & Verification Profile</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {seller.profile ? (
              <>
                <p>
                  <strong>Business:</strong> {seller.profile.businessName} (
                  {seller.profile.businessType})
                </p>
                <p>
                  <strong>Contact:</strong> {seller.profile.contactName} ·{" "}
                  {seller.profile.contactEmail} · {seller.profile.contactPhone}
                </p>
                <p>
                  <strong>Address:</strong> {seller.profile.addressLine1},{" "}
                  {seller.profile.city}, {seller.profile.state}{" "}
                  {seller.profile.postalCode}, {seller.profile.country}
                </p>
                <p>
                  <strong>Reg #:</strong>{" "}
                  {seller.profile.businessRegistrationNumber ?? "—"} ·{" "}
                  <strong>Tax ID:</strong> {seller.profile.taxId ?? "—"}
                </p>
              </>
            ) : (
              <p className="text-muted-foreground">No profile recorded.</p>
            )}

            <div className="pt-3 space-y-1.5">
              <p className="text-xs font-semibold uppercase text-muted-foreground">
                Documents ({seller.documents.length})
              </p>
              {seller.documents.map((doc) => (
                <div
                  key={doc.id}
                  className="flex items-center justify-between rounded border border-border px-3 py-2 text-xs"
                >
                  <span>
                    {doc.title} ({doc.documentType})
                  </span>
                  <a
                    href={`/api/documents/${encodeURIComponent(doc.id)}/file`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-primary hover:underline"
                  >
                    Open <ExternalLink className="size-3" />
                  </a>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Account Status History</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            {seller.statusHistory.map((h) => (
              <div
                key={h.id}
                className="rounded-lg border border-border p-3 space-y-1"
              >
                <div className="flex items-center justify-between">
                  <span className="font-medium">
                    {h.fromStatus ?? "NEW"} → {h.toStatus}
                  </span>
                  <span className="text-muted-foreground">
                    {formatDateTime(h.createdAt)}
                  </span>
                </div>
                {h.reason ? <p>{h.reason}</p> : null}
                {h.changedBy ? (
                  <p className="text-muted-foreground">
                    By {h.changedBy.name} ({h.changedBy.email})
                  </p>
                ) : null}
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Seller Products ({seller.products.length})</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Product</TableHead>
                <TableHead>SKU</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>Price</TableHead>
                <TableHead>Stock</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {seller.products.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={6}
                    className="py-6 text-center text-muted-foreground"
                  >
                    No products listed yet.
                  </TableCell>
                </TableRow>
              ) : (
                seller.products.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell className="font-medium">{p.name}</TableCell>
                    <TableCell className="font-mono text-xs">{p.sku}</TableCell>
                    <TableCell>{p.category.name}</TableCell>
                    <TableCell>{formatCurrency(p.price)}</TableCell>
                    <TableCell>{p.stockQuantity}</TableCell>
                    <TableCell>
                      <StatusBadge status={p.status} />
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
