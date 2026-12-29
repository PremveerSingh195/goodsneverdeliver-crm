"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label, Textarea } from "@/components/ui/input";
import { SelectNative, Switch } from "@/components/ui/primitives";

export function SellerReturnActions({
  returnId,
  currentStatus,
  allowDirectDecision,
  alreadyRestocked,
}: {
  returnId: string;
  currentStatus: string;
  allowDirectDecision: boolean;
  alreadyRestocked: boolean;
}) {
  const router = useRouter();
  const [status, setStatus] = useState(currentStatus);
  const [note, setNote] = useState("");
  const [restock, setRestock] = useState(false);
  const [comment, setComment] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleStatusUpdate() {
    setLoading(true);
    try {
      const res = await fetch(`/api/seller/returns/${returnId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          status,
          note: note.trim() || undefined,
          restockInventory: restock,
        }),
      });
      const json = (await res.json()) as { success: boolean; error?: string };
      if (!res.ok || !json.success) {
        toast.error(json.error ?? "Failed to update return");
        return;
      }
      toast.success("Return progress updated");
      setNote("");
      router.refresh();
    } finally {
      setLoading(false);
    }
  }

  async function handleAddComment() {
    if (comment.trim().length < 2) {
      toast.error("Comment cannot be empty");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`/api/seller/returns/${returnId}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ comment: comment.trim() }),
      });
      const json = (await res.json()) as { success: boolean; error?: string };
      if (!res.ok || !json.success) {
        toast.error(json.error ?? "Failed to add comment");
        return;
      }
      toast.success("Comment added");
      setComment("");
      router.refresh();
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle className="text-sm font-semibold">
            Return Progress & Decision
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {!allowDirectDecision ? (
            <p className="rounded bg-amber-50 p-2.5 text-xs text-amber-800 border border-amber-200">
              Platform policy requires admin approval/rejection for returns. You
              can still mark items under review, pickup scheduled, or received.
            </p>
          ) : null}

          <div className="space-y-1">
            <Label>Target Status</Label>
            <SelectNative
              value={status}
              onChange={(e) => setStatus(e.target.value)}
            >
              <option value="UNDER_REVIEW">UNDER_REVIEW</option>
              {allowDirectDecision ? (
                <>
                  <option value="APPROVED">APPROVED</option>
                  <option value="REJECTED">REJECTED</option>
                </>
              ) : null}
              <option value="PICKUP_SCHEDULED">PICKUP_SCHEDULED</option>
              <option value="RECEIVED">RECEIVED</option>
              <option value="COMPLETED">COMPLETED</option>
            </SelectNative>
          </div>

          {(status === "RECEIVED" || status === "COMPLETED") &&
          !alreadyRestocked ? (
            <div className="flex items-center justify-between rounded border border-border p-2.5 text-xs">
              <span>Restock returned units back into sellable inventory</span>
              <Switch checked={restock} onCheckedChange={setRestock} />
            </div>
          ) : null}

          <div className="space-y-1">
            <Label>Decision / Logistics Note</Label>
            <Textarea
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Inspection findings, pickup AWB, or decision note..."
            />
          </div>

          <Button
            size="sm"
            disabled={loading}
            onClick={() => void handleStatusUpdate()}
          >
            Update Return Status
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-sm font-semibold">Add Comment</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <Textarea
            rows={3}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="Write a comment regarding item condition or return logistics..."
          />
          <Button
            size="sm"
            variant="outline"
            disabled={loading}
            onClick={() => void handleAddComment()}
          >
            Post Comment
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
