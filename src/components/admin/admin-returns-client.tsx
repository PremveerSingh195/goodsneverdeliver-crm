"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { formatDateTime } from "@/lib/utils";
import { StatusBadge } from "@/components/common/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label, Textarea } from "@/components/ui/input";
import { SelectNative } from "@/components/ui/primitives";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export interface AdminReturnRow {
  id: string;
  returnNumber: string;
  status: string;
  reason: string;
  description: string | null;
  evidenceUrls: string[];
  isAdminOverride: boolean;
  createdAt: string | Date;
  order: { orderNumber: string };
  product: { name: string };
  seller: { sellerCode: string; store: { storeName: string } | null };
  customer: { name: string; email: string };
}

export function AdminReturnsClient({
  initialReturns,
}: {
  initialReturns: AdminReturnRow[];
}) {
  const router = useRouter();
  const [returns, setReturns] = useState(initialReturns);
  const [selected, setSelected] = useState<AdminReturnRow | null>(null);
  const [targetStatus, setTargetStatus] = useState("APPROVED");
  const [overrideNote, setOverrideNote] = useState("");
  const [loading, setLoading] = useState(false);

  async function submitOverride() {
    if (!selected || overrideNote.trim().length < 3) {
      toast.error("Please provide an override explanation");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/returns/${selected.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          status: targetStatus,
          overrideNote: overrideNote.trim(),
        }),
      });
      const json = (await res.json()) as {
        success: boolean;
        error?: string;
      };
      if (!res.ok || !json.success) {
        toast.error(json.error ?? "Override failed");
        return;
      }
      toast.success("Admin return override applied");
      setReturns((prev) =>
        prev.map((r) =>
          r.id === selected.id
            ? { ...r, status: targetStatus, isAdminOverride: true }
            : r
        )
      );
      setSelected(null);
      setOverrideNote("");
      router.refresh();
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Return #</TableHead>
                <TableHead>Order #</TableHead>
                <TableHead>Seller</TableHead>
                <TableHead>Product</TableHead>
                <TableHead>Customer</TableHead>
                <TableHead>Reason</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Date</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {returns.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={9}
                    className="py-10 text-center text-muted-foreground"
                  >
                    No return requests recorded yet.
                  </TableCell>
                </TableRow>
              ) : (
                returns.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell className="font-mono text-xs">
                      {r.returnNumber}
                    </TableCell>
                    <TableCell className="font-mono text-xs">
                      {r.order.orderNumber}
                    </TableCell>
                    <TableCell className="text-xs">
                      {r.seller.store?.storeName ?? r.seller.sellerCode}
                    </TableCell>
                    <TableCell className="text-xs font-medium">
                      {r.product.name}
                    </TableCell>
                    <TableCell className="text-xs">{r.customer.name}</TableCell>
                    <TableCell className="text-xs max-w-[200px] truncate">
                      {r.reason}
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={r.status} />
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {formatDateTime(r.createdAt)}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setSelected(r);
                          setTargetStatus(r.status === "REJECTED" ? "APPROVED" : r.status);
                        }}
                      >
                        Override
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog
        open={Boolean(selected)}
        onOpenChange={(open) => !open && setSelected(null)}
      >
        <DialogContent>
          {selected ? (
            <>
              <DialogHeader>
                <DialogTitle>
                  Return Override: {selected.returnNumber}
                </DialogTitle>
                <DialogDescription>
                  Override seller decision according to marketplace policy.
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-3 text-sm mt-2">
                <p>
                  <strong>Reason:</strong> {selected.reason}
                </p>
                {selected.description ? (
                  <p className="text-xs text-muted-foreground">
                    {selected.description}
                  </p>
                ) : null}
                {selected.evidenceUrls.length > 0 ? (
                  <div className="space-y-1 text-xs">
                    <p className="font-medium">Evidence:</p>
                    {selected.evidenceUrls.map((url) => (
                      <a
                        key={url}
                        href={url}
                        target="_blank"
                        rel="noreferrer"
                        className="block text-primary underline truncate"
                      >
                        {url}
                      </a>
                    ))}
                  </div>
                ) : null}
                <div className="space-y-1.5">
                  <Label>Override Status</Label>
                  <SelectNative
                    value={targetStatus}
                    onChange={(e) => setTargetStatus(e.target.value)}
                  >
                    <option value="UNDER_REVIEW">UNDER_REVIEW</option>
                    <option value="APPROVED">APPROVED</option>
                    <option value="REJECTED">REJECTED</option>
                    <option value="PICKUP_SCHEDULED">PICKUP_SCHEDULED</option>
                    <option value="RECEIVED">RECEIVED</option>
                    <option value="COMPLETED">COMPLETED</option>
                  </SelectNative>
                </div>
                <div className="space-y-1.5">
                  <Label>Admin Override Note *</Label>
                  <Textarea
                    value={overrideNote}
                    onChange={(e) => setOverrideNote(e.target.value)}
                    rows={3}
                    placeholder="Document policy justification..."
                  />
                </div>
              </div>
              <DialogFooter>
                <Button
                  variant="outline"
                  onClick={() => setSelected(null)}
                  disabled={loading}
                >
                  Cancel
                </Button>
                <Button onClick={submitOverride} disabled={loading}>
                  {loading ? "Saving..." : "Apply Override"}
                </Button>
              </DialogFooter>
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </>
  );
}
