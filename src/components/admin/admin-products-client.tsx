"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { formatCurrency } from "@/lib/money";
import { formatDate } from "@/lib/utils";
import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { StatusBadge } from "@/components/common/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { SelectNative } from "@/components/ui/primitives";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export interface AdminProductRow {
  id: string;
  name: string;
  sku: string;
  price: number;
  stockQuantity: number;
  status: string;
  rejectionReason: string | null;
  createdAt: string | Date;
  category: { name: string };
  seller: {
    id: string;
    sellerCode: string;
    store: { storeName: string } | null;
  } | null;
  approvalHistory: Array<{
    id: string;
    fromStatus: string | null;
    toStatus: string;
    reason: string | null;
    note: string | null;
    createdAt: string | Date;
  }>;
}

export function AdminProductsClient({
  initialProducts,
}: {
  initialProducts: AdminProductRow[];
}) {
  const router = useRouter();
  const [products, setProducts] = useState(initialProducts);
  const [statusFilter, setStatusFilter] = useState("");
  const [search, setSearch] = useState("");
  const [rejectTargetId, setRejectTargetId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function refresh(nextStatus = statusFilter, nextSearch = search) {
    const params = new URLSearchParams();
    if (nextStatus) params.set("status", nextStatus);
    if (nextSearch.trim()) params.set("search", nextSearch.trim());
    const res = await fetch(`/api/admin/products?${params.toString()}`, {
      credentials: "include",
    });
    const json = (await res.json()) as {
      success: boolean;
      data?: { products: AdminProductRow[] };
    };
    if (res.ok && json.success && json.data) {
      setProducts(json.data.products);
    }
  }

  async function moderate(
    productId: string,
    action: "APPROVE" | "REJECT" | "UNPUBLISH" | "ARCHIVE",
    reason?: string
  ) {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/products/${productId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ action, reason }),
      });
      const json = (await res.json()) as {
        success: boolean;
        error?: string;
        message?: string;
      };
      if (!res.ok || !json.success) {
        toast.error(json.error ?? "Moderation failed");
        return;
      }
      toast.success(json.message ?? "Product status updated");
      setRejectTargetId(null);
      await refresh();
      router.refresh();
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="p-4 flex flex-wrap items-center gap-3">
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by product name or SKU..."
            className="flex-1 min-w-[220px]"
            onKeyDown={(e) => {
              if (e.key === "Enter") void refresh(statusFilter, search);
            }}
          />
          <SelectNative
            value={statusFilter}
            onChange={(e) => {
              const next = e.target.value;
              setStatusFilter(next);
              void refresh(next, search);
            }}
            className="w-48"
          >
            <option value="">All Statuses</option>
            <option value="PENDING_REVIEW">Pending Review</option>
            <option value="APPROVED">Approved</option>
            <option value="PUBLISHED">Published</option>
            <option value="REJECTED">Rejected</option>
            <option value="DRAFT">Draft</option>
            <option value="ACTIVE">Active (Legacy)</option>
            <option value="ARCHIVED">Archived</option>
          </SelectNative>
          <Button
            variant="secondary"
            onClick={() => void refresh(statusFilter, search)}
          >
            Filter
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Product</TableHead>
                <TableHead>Seller / Store</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>Price</TableHead>
                <TableHead>Stock</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Created</TableHead>
                <TableHead className="text-right">Moderation</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {products.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={8}
                    className="py-10 text-center text-muted-foreground"
                  >
                    No products found.
                  </TableCell>
                </TableRow>
              ) : (
                products.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell>
                      <p className="font-medium">{p.name}</p>
                      <p className="font-mono text-xs text-muted-foreground">
                        {p.sku}
                      </p>
                      {p.rejectionReason ? (
                        <p className="text-xs text-rose-700 mt-0.5">
                          Rejected: {p.rejectionReason}
                        </p>
                      ) : null}
                    </TableCell>
                    <TableCell className="text-xs">
                      {p.seller ? (
                        <>
                          <p className="font-medium">
                            {p.seller.store?.storeName ?? "—"}
                          </p>
                          <p className="text-muted-foreground font-mono">
                            {p.seller.sellerCode}
                          </p>
                        </>
                      ) : (
                        <span className="text-muted-foreground">Platform</span>
                      )}
                    </TableCell>
                    <TableCell className="text-xs">{p.category.name}</TableCell>
                    <TableCell>{formatCurrency(p.price)}</TableCell>
                    <TableCell>{p.stockQuantity}</TableCell>
                    <TableCell>
                      <StatusBadge status={p.status} />
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {formatDate(p.createdAt)}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1.5">
                        {p.status === "PENDING_REVIEW" ||
                        p.status === "APPROVED" ||
                        p.status === "DRAFT" ||
                        p.status === "REJECTED" ? (
                          <Button
                            size="sm"
                            disabled={loading}
                            onClick={() => void moderate(p.id, "APPROVE")}
                          >
                            Approve &amp; Publish
                          </Button>
                        ) : null}
                        {p.status === "PENDING_REVIEW" ||
                        p.status === "APPROVED" ||
                        p.status === "PUBLISHED" ? (
                          <Button
                            size="sm"
                            variant="destructive-soft"
                            disabled={loading}
                            onClick={() => setRejectTargetId(p.id)}
                          >
                            Reject
                          </Button>
                        ) : null}
                        {p.status === "PUBLISHED" || p.status === "ACTIVE" ? (
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={loading}
                            onClick={() => void moderate(p.id, "UNPUBLISH")}
                          >
                            Unpublish
                          </Button>
                        ) : null}
                        {p.status !== "ARCHIVED" ? (
                          <Button
                            size="sm"
                            variant="ghost"
                            disabled={loading}
                            onClick={() => void moderate(p.id, "ARCHIVE")}
                          >
                            Archive
                          </Button>
                        ) : null}
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <ConfirmDialog
        open={Boolean(rejectTargetId)}
        onOpenChange={(open) => !open && setRejectTargetId(null)}
        title="Reject Product Listing"
        description="Provide a reason so the seller can correct the listing before resubmitting."
        confirmLabel="Reject Product"
        confirmVariant="destructive"
        requireReason
        reasonLabel="Rejection Reason *"
        loading={loading}
        onConfirm={(reason) =>
          rejectTargetId ? moderate(rejectTargetId, "REJECT", reason) : undefined
        }
      />
    </div>
  );
}
