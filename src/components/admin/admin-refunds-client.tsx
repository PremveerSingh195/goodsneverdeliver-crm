"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { formatCurrency } from "@/lib/money";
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export interface AdminRefundRow {
  id: string;
  refundNumber: string;
  amount: number;
  currency: string;
  reason: string;
  sellerResponse: string | null;
  status: string;
  createdAt: string | Date;
  order: { orderNumber: string; paymentStatus: string };
  seller: { sellerCode: string; store: { storeName: string } | null };
  refund: {
    razorpayRefundId: string | null;
    status: string;
  } | null;
}

export function AdminRefundsClient({
  initialRefunds,
}: {
  initialRefunds: AdminRefundRow[];
}) {
  const router = useRouter();
  const [refunds] = useState(initialRefunds);
  const [selected, setSelected] = useState<AdminRefundRow | null>(null);
  const [adminNote, setAdminNote] = useState("");
  const [loading, setLoading] = useState(false);

  async function processAction(
    action: "MARK_UNDER_REVIEW" | "APPROVE_AND_REFUND" | "REJECT"
  ) {
    if (!selected) return;
    if (action === "REJECT" && adminNote.trim().length < 3) {
      toast.error("Provide a note explaining the rejection");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(`/api/admin/refunds/${selected.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          action,
          adminNote: adminNote.trim() || undefined,
        }),
      });
      const json = (await res.json()) as {
        success: boolean;
        error?: string;
        message?: string;
      };
      if (!res.ok || !json.success) {
        toast.error(json.error ?? "Refund action failed");
        return;
      }
      toast.success(json.message ?? "Refund updated");
      setSelected(null);
      setAdminNote("");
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
                <TableHead>Refund #</TableHead>
                <TableHead>Order #</TableHead>
                <TableHead>Seller</TableHead>
                <TableHead>Amount</TableHead>
                <TableHead>Reason</TableHead>
                <TableHead>Gateway Refund</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Date</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {refunds.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={9}
                    className="py-10 text-center text-muted-foreground"
                  >
                    No refund requests recorded yet.
                  </TableCell>
                </TableRow>
              ) : (
                refunds.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell className="font-mono text-xs">
                      {r.refundNumber}
                    </TableCell>
                    <TableCell className="font-mono text-xs">
                      {r.order.orderNumber}
                    </TableCell>
                    <TableCell className="text-xs">
                      {r.seller.store?.storeName ?? r.seller.sellerCode}
                    </TableCell>
                    <TableCell className="font-medium">
                      {formatCurrency(r.amount, r.currency)}
                    </TableCell>
                    <TableCell className="text-xs max-w-[180px] truncate">
                      {r.reason}
                    </TableCell>
                    <TableCell className="text-xs font-mono">
                      {r.refund?.razorpayRefundId ? (
                        <span>
                          {r.refund.razorpayRefundId} ({r.refund.status})
                        </span>
                      ) : (
                        <span className="text-muted-foreground">Not initiated</span>
                      )}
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
                        onClick={() => setSelected(r)}
                      >
                        Process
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
                  Process Refund {selected.refundNumber}
                </DialogTitle>
                <DialogDescription>
                  Executes through the authoritative Razorpay payment backend
                  and records verified provider status.
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-3 text-sm mt-2">
                <p>
                  <strong>Amount:</strong>{" "}
                  {formatCurrency(selected.amount, selected.currency)}
                </p>
                <p>
                  <strong>Reason:</strong> {selected.reason}
                </p>
                {selected.sellerResponse ? (
                  <p className="rounded bg-muted/50 p-2.5 text-xs">
                    <strong>Seller Response:</strong> {selected.sellerResponse}
                  </p>
                ) : null}
                <div className="space-y-1.5">
                  <Label>Admin Note</Label>
                  <Textarea
                    value={adminNote}
                    onChange={(e) => setAdminNote(e.target.value)}
                    rows={3}
                    placeholder="Audit note or rejection explanation..."
                  />
                </div>
              </div>
              <DialogFooter className="gap-2">
                {selected.status !== "COMPLETED" ? (
                  <>
                    <Button
                      variant="outline"
                      disabled={loading}
                      onClick={() => void processAction("MARK_UNDER_REVIEW")}
                    >
                      Under Review
                    </Button>
                    <Button
                      variant="destructive"
                      disabled={loading}
                      onClick={() => void processAction("REJECT")}
                    >
                      Reject
                    </Button>
                    <Button
                      disabled={loading}
                      onClick={() => void processAction("APPROVE_AND_REFUND")}
                    >
                      {loading ? "Processing..." : "Approve & Refund via Razorpay"}
                    </Button>
                  </>
                ) : (
                  <Button variant="outline" onClick={() => setSelected(null)}>
                    Close
                  </Button>
                )}
              </DialogFooter>
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </>
  );
}
