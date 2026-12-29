"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Copy, Edit, Eye, Plus, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { ROUTES } from "@/constants/routes";
import { formatCurrency } from "@/lib/money";
import { formatDate } from "@/lib/utils";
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

export interface SellerProductListItem {
  id: string;
  name: string;
  sku: string;
  price: number;
  stockQuantity: number;
  availableQuantity: number;
  soldCount: number;
  status: string;
  createdAt: string | Date;
  category: { id: string; name: string };
  images: Array<{ optimizedUrl: string; url: string }>;
}

export function SellerProductsClient({
  initialProducts,
  categories,
}: {
  initialProducts: SellerProductListItem[];
  categories: Array<{ id: string; name: string }>;
}) {
  const router = useRouter();
  const [products, setProducts] = useState(initialProducts);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [sort, setSort] = useState("newest");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);

  async function refresh(overrides?: {
    search?: string;
    status?: string;
    categoryId?: string;
    sort?: string;
  }) {
    const params = new URLSearchParams();
    const s = overrides?.search ?? search;
    const st = overrides?.status ?? statusFilter;
    const cat = overrides?.categoryId ?? categoryFilter;
    const sr = overrides?.sort ?? sort;
    if (s.trim()) params.set("search", s.trim());
    if (st) params.set("status", st);
    if (cat) params.set("categoryId", cat);
    if (sr) params.set("sort", sr);

    const res = await fetch(`/api/seller/products?${params.toString()}`, {
      credentials: "include",
    });
    const json = (await res.json()) as {
      success: boolean;
      data?: { products: SellerProductListItem[] };
    };
    if (res.ok && json.success && json.data) {
      setProducts(json.data.products);
      setSelectedIds([]);
    }
  }

  function toggleSelect(id: string) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  }

  async function handleBulk(
    action: "SUBMIT_FOR_REVIEW" | "PUBLISH" | "ARCHIVE"
  ) {
    if (selectedIds.length === 0) return;
    setLoading(true);
    try {
      const res = await fetch("/api/seller/products/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ productIds: selectedIds, action }),
      });
      const json = (await res.json()) as {
        success: boolean;
        error?: string;
      };
      if (!res.ok || !json.success) {
        toast.error(json.error ?? "Bulk action failed");
        return;
      }
      toast.success("Bulk update completed");
      await refresh();
      router.refresh();
    } finally {
      setLoading(false);
    }
  }

  async function handleDuplicate(id: string) {
    setLoading(true);
    try {
      const res = await fetch(`/api/seller/products/${id}/duplicate`, {
        method: "POST",
        credentials: "include",
      });
      const json = (await res.json()) as { success: boolean; error?: string };
      if (!res.ok || !json.success) {
        toast.error(json.error ?? "Duplicate failed");
        return;
      }
      toast.success("Product duplicated as draft");
      await refresh();
    } finally {
      setLoading(false);
    }
  }

  async function handleDelete(id: string) {
    setLoading(true);
    try {
      const res = await fetch(`/api/seller/products/${id}`, {
        method: "DELETE",
        credentials: "include",
      });
      const json = (await res.json()) as { success: boolean; error?: string };
      if (!res.ok || !json.success) {
        toast.error(json.error ?? "Delete failed");
        return;
      }
      toast.success("Product deleted");
      await refresh();
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 flex-1">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search className="size-4 text-muted-foreground absolute left-3 top-2.5" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name or SKU..."
              className="pl-9"
              onKeyDown={(e) => {
                if (e.key === "Enter") void refresh();
              }}
            />
          </div>

          <SelectNative
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              void refresh({ status: e.target.value });
            }}
            className="w-40"
          >
            <option value="">All Statuses</option>
            <option value="DRAFT">Draft</option>
            <option value="PENDING_REVIEW">Pending Review</option>
            <option value="APPROVED">Approved</option>
            <option value="PUBLISHED">Published</option>
            <option value="REJECTED">Rejected</option>
            <option value="ARCHIVED">Archived</option>
          </SelectNative>

          <SelectNative
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value);
              void refresh({ categoryId: e.target.value });
            }}
            className="w-44"
          >
            <option value="">All Categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </SelectNative>

          <SelectNative
            value={sort}
            onChange={(e) => {
              setSort(e.target.value);
              void refresh({ sort: e.target.value });
            }}
            className="w-36"
          >
            <option value="newest">Newest</option>
            <option value="price_asc">Price: Low-High</option>
            <option value="price_desc">Price: High-Low</option>
            <option value="stock_asc">Lowest Stock</option>
            <option value="best_selling">Best Selling</option>
          </SelectNative>
        </div>

        <Button asChild>
          <Link href={ROUTES.sellerProductCreate}>
            <Plus className="size-4" /> Create Product
          </Link>
        </Button>
      </div>

      {selectedIds.length > 0 ? (
        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-muted/50 px-4 py-2 text-xs">
          <span className="font-medium">{selectedIds.length} selected</span>
          <Button
            size="sm"
            variant="outline"
            disabled={loading}
            onClick={() => void handleBulk("SUBMIT_FOR_REVIEW")}
          >
            Submit for Review
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={loading}
            onClick={() => void handleBulk("PUBLISH")}
          >
            Publish Approved
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={loading}
            onClick={() => void handleBulk("ARCHIVE")}
          >
            Archive
          </Button>
        </div>
      ) : null}

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-10">
                  <input
                    type="checkbox"
                    checked={
                      products.length > 0 &&
                      selectedIds.length === products.length
                    }
                    onChange={(e) =>
                      setSelectedIds(
                        e.target.checked ? products.map((p) => p.id) : []
                      )
                    }
                  />
                </TableHead>
                <TableHead>Product</TableHead>
                <TableHead>SKU</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>Price</TableHead>
                <TableHead>Stock</TableHead>
                <TableHead>Sold</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Created</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {products.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={10}
                    className="py-10 text-center text-muted-foreground"
                  >
                    No products found. Create your first product to get started.
                  </TableCell>
                </TableRow>
              ) : (
                products.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell>
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(p.id)}
                        onChange={() => toggleSelect(p.id)}
                      />
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        {p.images[0] ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={p.images[0].optimizedUrl || p.images[0].url}
                            alt={p.name}
                            className="size-10 rounded-md object-cover border border-border"
                          />
                        ) : (
                          <div className="size-10 rounded-md bg-muted border border-border" />
                        )}
                        <Link
                          href={ROUTES.sellerProductDetail(p.id)}
                          className="font-medium hover:underline"
                        >
                          {p.name}
                        </Link>
                      </div>
                    </TableCell>
                    <TableCell className="font-mono text-xs">{p.sku}</TableCell>
                    <TableCell className="text-xs">{p.category.name}</TableCell>
                    <TableCell>{formatCurrency(p.price)}</TableCell>
                    <TableCell>{p.availableQuantity}</TableCell>
                    <TableCell>{p.soldCount}</TableCell>
                    <TableCell>
                      <StatusBadge status={p.status} />
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {formatDate(p.createdAt)}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1">
                        <Button size="icon-sm" variant="ghost" asChild>
                          <Link
                            href={ROUTES.sellerProductDetail(p.id)}
                            title="View"
                          >
                            <Eye className="size-3.5" />
                          </Link>
                        </Button>
                        <Button size="icon-sm" variant="ghost" asChild>
                          <Link
                            href={ROUTES.sellerProductEdit(p.id)}
                            title="Edit"
                          >
                            <Edit className="size-3.5" />
                          </Link>
                        </Button>
                        <Button
                          size="icon-sm"
                          variant="ghost"
                          disabled={loading}
                          onClick={() => void handleDuplicate(p.id)}
                          title="Duplicate"
                        >
                          <Copy className="size-3.5" />
                        </Button>
                        <Button
                          size="icon-sm"
                          variant="ghost"
                          disabled={loading}
                          onClick={() => void handleDelete(p.id)}
                          title="Delete"
                        >
                          <Trash2 className="size-3.5 text-destructive" />
                        </Button>
                      </div>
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
