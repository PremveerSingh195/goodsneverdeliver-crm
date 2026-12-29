"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label, Textarea } from "@/components/ui/input";
import { SelectNative } from "@/components/ui/primitives";

export function SellerRefundResponse({
  refundId,
  status,
  existingResponse,
}: {
  refundId: string;
  status: string;
  existingResponse: string | null;
}) {
  const router = useRouter();
  const [recommendation, setRecommendation] = useState<"ENDORSE" | "DISPUTE">(
    "ENDORSE"
  );
  const [response, setResponse] = useState(existingResponse ?? "");
  const [loading, setLoading] = useState(false);

  const isClosed = status === "COMPLETED" || status === "REJECTED";

  async function handleSubmit() {
    if (response.trim().length < 3) {
      toast.error("Please enter your response");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`/api/seller/refunds/${refundId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          response: response.trim(),
          recommendedAction: recommendation,
        }),
      });
      const json = (await res.json()) as { success: boolean; error?: string };
      if (!res.ok || !json.success) {
        toast.error(json.error ?? "Failed to submit response");
        return;
      }
      toast.success("Response submitted to platform admin");
      router.refresh();
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-sm font-semibold">
          Seller Response
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <p className="text-xs text-muted-foreground">
          Sellers cannot directly issue Razorpay refunds or mark payment
          transactions completed. Submit your recommendation for the platform
          administrator to review and execute via Razorpay.
        </p>

        {!isClosed ? (
          <>
            <div className="space-y-1">
              <Label>Recommendation</Label>
              <SelectNative
                value={recommendation}
                onChange={(e) =>
                  setRecommendation(e.target.value as "ENDORSE" | "DISPUTE")
                }
              >
                <option value="ENDORSE">Endorse Refund</option>
                <option value="DISPUTE">Dispute Refund Request</option>
              </SelectNative>
            </div>
            <div className="space-y-1">
              <Label>Response Details *</Label>
              <Textarea
                rows={3}
                value={response}
                onChange={(e) => setResponse(e.target.value)}
                placeholder="Provide inspection notes or context for this refund..."
              />
            </div>
            <Button size="sm" disabled={loading} onClick={handleSubmit}>
              {loading ? "Submitting..." : "Submit Seller Response"}
            </Button>
          </>
        ) : (
          <p className="text-xs font-medium">
            This refund request is finalized ({status}).
          </p>
        )}
      </CardContent>
    </Card>
  );
}
