"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { formatDateTime } from "@/lib/utils";
import { StatusBadge } from "@/components/common/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input, Label } from "@/components/ui/input";
import { SelectNative } from "@/components/ui/primitives";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export interface InventoryItemRow {
  kind: "PRODUCT" | "VARIANT";
  productId: string;
  variantId: string | null;
  productName: string;
  variantName: string | null;
  sku: string;
  stockQuantity: number;
  reservedQuantity: number;
  availableQuantity: number;
  soldCount: number;
  lowStockThreshold: number;
  stockState: "IN_STOCK" | "LOW_STOCK" | "OUT_OF_STOCK";
}

export interface InventoryMovementRow {
  id: string;
  type: string;
  quantityChange: number;
  stockBefore: number;
  stockAfter: number;
  reason: string | null;
  createdAt: string | Date;
  product: { name: string; sku: string };
  variant: { name: string; sku: string } | null;
  actor: { name: string } | null;
}

export function SellerInventoryClient({
  initialItems,
  initialMovements,
  summary,
}: {
  initialItems: InventoryItemRow[];
  initialMovements: InventoryMovementRow[];
  summary: {
    totalItems: number;
    lowStockCount: number;
    outOfStockCount: number;
  };
}) {
  const router = useRouter();
  const [items, setItems] = useState(initialItems);
  const [stockFilter, setStockFilter] = useState<"all" | "low" | "out">("all");
  const [adjusting, setAdjusting] = useState<InventoryItemRow | null>(null);
  const [delta, setDelta] = useState("10");
  const [adjustType, setAdjustType] = useState<"RESTOCK" | "ADJUSTMENT">(
    "RESTOCK"
  );
  const [reason, setReason] = useState("");
  const [loading, setLoading] = useState(false);

  async function refreshInventory(nextState = stockFilter) {
    const res = await fetch(
      `/api/seller/inventory?stockState=${nextState}&limit=50`,
      { credentials: "include" }
    );
    const json = (await res.json()) as {
      success: boolean;
      data?: { items: InventoryItemRow[] };
    };
    if (res.ok && json.success && json.data) {
      setItems(json.data.items);
    }
  }

  async function submitAdjustment() {
    if (!adjusting) return;
    const numericDelta = Number(delta);
    if (!Number.isInteger(numericDelta) || numericDelta === 0) {
      toast.error("Quantity change must be a non-zero integer");
      return;
    }
    if (reason.trim().length < 2) {
      toast.error("Adjustment reason is required");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/seller/inventory", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          productId: adjusting.productId,
          variantId: adjusting.variantId,
          quantityDelta: numericDelta,
          type: adjustType,
          reason: reason.trim(),
        }),
      });
      const json = (await res.json()) as { success: boolean; error?: string };
      if (!res.ok || !json.success) {
        toast.error(json.error ?? "Failed to update inventory");
        return;
      }
      toast.success("Inventory updated safely");
      setAdjusting(null);
      setReason("");
      await refreshInventory();
      router.refresh();
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-2">
        <Button
          size="sm"
          variant={stockFilter === "all" ? "default" : "outline"}
          onClick={() => {
            setStockFilter("all");
            void refreshInventory("all");
          }}
        >
          All SKUs ({summary.totalItems})
        </Button>
        <Button
          size="sm"
          variant={stockFilter === "low" ? "default" : "outline"}
          onClick={() => {
            setStockFilter("low");
            void refreshInventory("low");
          }}
        >
          Low Stock ({summary.lowStockCount})
        </Button>
        <Button
          size="sm"
          variant={stockFilter === "out" ? "default" : "outline"}
          onClick={() => {
            setStockFilter("out");
            void refreshInventory("out");
          }}
        >
          Out of Stock ({summary.outOfStockCount})
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-sm font-semibold">
            Live Inventory Levels
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Product / Variant</TableHead>
                <TableHead>SKU</TableHead>
                <TableHead>Total Stock</TableHead>
                <TableHead>Reserved</TableHead>
                <TableHead>Available</TableHead>
                <TableHead>Sold</TableHead>
                <TableHead>Alert State</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={8}
                    className="py-8 text-center text-muted-foreground"
                  >
                    No inventory records match this filter.
                  </TableCell>
                </TableRow>
              ) : (
                items.map((item) => (
                  <TableRow key={`${item.productId}-${item.variantId ?? "base"}`}>
                    <TableCell>
                      <p className="font-medium">{item.productName}</p>
                      {item.variantName ? (
                        <p className="text-xs text-muted-foreground">
                          Variant: {item.variantName}
                        </p>
                      ) : null}
                    </TableCell>
                    <TableCell className="font-mono text-xs">{item.sku}</TableCell>
                    <TableCell>{item.stockQuantity}</TableCell>
                    <TableCell>{item.reservedQuantity}</TableCell>
                    <TableCell className="font-semibold">
                      {item.availableQuantity}
                    </TableCell>
                    <TableCell>{item.soldCount}</TableCell>
                    <TableCell>
                      <StatusBadge status={item.stockState} />
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setAdjusting(item);
                          setDelta("10");
                          setAdjustType("RESTOCK");
                        }}
                      >
                        Adjust Stock
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-sm font-semibold">
            Inventory Movement Audit Trail
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Product</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Change</TableHead>
                <TableHead>Before → After</TableHead>
                <TableHead>Reason</TableHead>
                <TableHead>Updated By</TableHead>
                <TableHead>Date</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {initialMovements.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={7}
                    className="py-6 text-center text-muted-foreground"
                  >
                    No inventory adjustments recorded yet.
                  </TableCell>
                </TableRow>
              ) : (
                initialMovements.map((m) => (
                  <TableRow key={m.id}>
                    <TableCell className="text-xs">
                      <p className="font-medium">{m.product.name}</p>
                      <p className="font-mono text-muted-foreground">
                        {m.variant?.sku ?? m.product.sku}
                      </p>
                    </TableCell>
                    <TableCell className="text-xs font-medium">{m.type}</TableCell>
                    <TableCell
                      className={
                        m.quantityChange >= 0
                          ? "text-emerald-700 font-semibold"
                          : "text-rose-700 font-semibold"
                      }
                    >
                      {m.quantityChange >= 0
                        ? `+${m.quantityChange}`
                        : m.quantityChange}
                    </TableCell>
                    <TableCell className="text-xs">
                      {m.stockBefore} → {m.stockAfter}
                    </TableCell>
                    <TableCell className="text-xs">
                      {m.reason ?? "—"}
                    </TableCell>
                    <TableCell className="text-xs">
                      {m.actor?.name ?? "System"}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {formatDateTime(m.createdAt)}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog
        open={Boolean(adjusting)}
        onOpenChange={(open) => !open && setAdjusting(null)}
      >
        <DialogContent>
          {adjusting ? (
            <>
              <DialogHeader>
                <DialogTitle>Adjust Stock: {adjusting.sku}</DialogTitle>
                <DialogDescription>
                  Current stock: {adjusting.stockQuantity} · Reserved:{" "}
                  {adjusting.reservedQuantity} · Available:{" "}
                  {adjusting.availableQuantity}
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-3 mt-2">
                <div className="space-y-1">
                  <Label>Movement Type</Label>
                  <SelectNative
                    value={adjustType}
                    onChange={(e) =>
                      setAdjustType(e.target.value as "RESTOCK" | "ADJUSTMENT")
                    }
                  >
                    <option value="RESTOCK">RESTOCK (Incoming Stock)</option>
                    <option value="ADJUSTMENT">
                      ADJUSTMENT (Manual Correction)
                    </option>
                  </SelectNative>
                </div>
                <div className="space-y-1">
                  <Label>Quantity Delta (positive or negative)</Label>
                  <Input
                    type="number"
                    value={delta}
                    onChange={(e) => setDelta(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label>Adjustment Reason *</Label>
                  <Input
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="Warehouse restock batch #42 / cycle count"
                  />
                </div>
              </div>
              <DialogFooter>
                <Button
                  variant="outline"
                  onClick={() => setAdjusting(null)}
                  disabled={loading}
                >
                  Cancel
                </Button>
                <Button onClick={submitAdjustment} disabled={loading}>
                  {loading ? "Updating..." : "Save Stock Adjustment"}
                </Button>
              </DialogFooter>
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
