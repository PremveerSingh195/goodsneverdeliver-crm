"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { SELLER_ORDER_TRANSITIONS } from "@/constants";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label, Textarea } from "@/components/ui/input";

export function SellerOrderActions({
  sellerOrderId,
  currentStatus,
  paymentStatus,
  initialCarrier,
  initialTracking,
}: {
  sellerOrderId: string;
  currentStatus: string;
  paymentStatus: string;
  initialCarrier: string | null;
  initialTracking: string | null;
}) {
  const router = useRouter();
  const [carrier, setCarrier] = useState(initialCarrier ?? "");
  const [trackingNumber, setTrackingNumber] = useState(initialTracking ?? "");
  const [note, setNote] = useState("");
  const [loading, setLoading] = useState(false);

  const allowedTargets = SELLER_ORDER_TRANSITIONS[currentStatus] ?? [];

  async function transitionTo(targetStatus: string) {
    setLoading(true);
    try {
      const res = await fetch(`/api/seller/orders/${sellerOrderId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          status: targetStatus,
          carrier: carrier.trim() || undefined,
          trackingNumber: trackingNumber.trim() || undefined,
          note: note.trim() || undefined,
        }),
      });
      const json = (await res.json()) as { success: boolean; error?: string };
      if (!res.ok || !json.success) {
        toast.error(json.error ?? "Failed to update fulfillment");
        return;
      }
      toast.success(`Order updated to ${targetStatus}`);
      setNote("");
      router.refresh();
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-sm font-semibold">
          Fulfillment Actions
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {paymentStatus !== "SUCCESS" ? (
          <p className="rounded-md border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
            Customer payment is currently <strong>{paymentStatus}</strong>.
            Fulfillment progression unlocks once Razorpay payment is captured.
            Sellers cannot mark payments as paid.
          </p>
        ) : null}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <Label htmlFor="carrier">Shipping Carrier</Label>
            <Input
              id="carrier"
              value={carrier}
              onChange={(e) => setCarrier(e.target.value)}
              placeholder="Delhivery / BlueDart"
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="tracking">Tracking Number</Label>
            <Input
              id="tracking"
              value={trackingNumber}
              onChange={(e) => setTrackingNumber(e.target.value)}
              placeholder="AWB-XXXXXXXX"
            />
          </div>
        </div>

        <div className="space-y-1">
          <Label htmlFor="fulfillment-note">Fulfillment / Cancel Note</Label>
          <Textarea
            id="fulfillment-note"
            rows={2}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Dispatch remarks or cancellation reason..."
          />
        </div>

        <div className="flex flex-wrap gap-2">
          {allowedTargets
            .filter((t) => t !== "CANCELLED")
            .map((target) => (
              <Button
                key={target}
                size="sm"
                variant={
                  target === "CANCELLATION_REQUESTED" ? "destructive-soft" : "default"
                }
                disabled={loading}
                onClick={() => void transitionTo(target)}
              >
                {target === "ACCEPTED" && "Accept Order"}
                {target === "PROCESSING" && "Start Processing"}
                {target === "READY_TO_SHIP" && "Mark Ready for Shipping"}
                {target === "SHIPPED" && "Mark Shipped"}
                {target === "DELIVERED" && "Mark Delivered"}
                {target === "CANCELLATION_REQUESTED" && "Request Cancellation"}
              </Button>
            ))}
        </div>
      </CardContent>
    </Card>
  );
}
