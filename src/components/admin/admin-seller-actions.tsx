"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";

export function AdminSellerActions({
  sellerId,
  currentStatus,
  currentCommissionOverride,
}: {
  sellerId: string;
  currentStatus: string;
  currentCommissionOverride: number | null;
}) {
  const router = useRouter();
  const [suspendOpen, setSuspendOpen] = useState(false);
  const [banOpen, setBanOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [commission, setCommission] = useState(
    currentCommissionOverride !== null ? String(currentCommissionOverride) : ""
  );

  async function callLifecycleEndpoint(
    action: "suspend" | "ban" | "reactivate",
    reason?: string
  ) {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/sellers/${sellerId}/${action}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ reason }),
      });
      const json = (await res.json()) as {
        success: boolean;
        error?: string;
        message?: string;
      };
      if (!res.ok || !json.success) {
        toast.error(json.error ?? `Failed to ${action} seller`);
        return;
      }
      toast.success(json.message ?? "Seller status updated");
      setSuspendOpen(false);
      setBanOpen(false);
      router.refresh();
    } catch {
      toast.error("Network error");
    } finally {
      setLoading(false);
    }
  }

  async function handleSaveCommission() {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/sellers/${sellerId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          commissionRateOverride: commission.trim()
            ? Number(commission)
            : null,
        }),
      });
      const json = (await res.json()) as { success: boolean; error?: string };
      if (!res.ok || !json.success) {
        toast.error(json.error ?? "Failed to update seller");
        return;
      }
      toast.success("Seller commission override saved");
      router.refresh();
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex flex-wrap items-end gap-3">
      <div className="flex items-end gap-2">
        <div className="space-y-1">
          <Label htmlFor="seller-comm">Commission Override %</Label>
          <Input
            id="seller-comm"
            type="number"
            min="0"
            max="50"
            step="0.5"
            value={commission}
            onChange={(e) => setCommission(e.target.value)}
            placeholder="Default"
            className="w-32 h-8 text-xs"
          />
        </div>
        <Button
          size="sm"
          variant="outline"
          disabled={loading}
          onClick={handleSaveCommission}
        >
          Save %
        </Button>
      </div>

      {currentStatus === "ACTIVE" ? (
        <Button
          size="sm"
          variant="outline"
          onClick={() => setSuspendOpen(true)}
          disabled={loading}
        >
          Suspend Seller
        </Button>
      ) : null}

      {currentStatus === "SUSPENDED" || currentStatus === "PENDING" ? (
        <Button
          size="sm"
          onClick={() => void callLifecycleEndpoint("reactivate")}
          disabled={loading}
        >
          Reactivate Seller
        </Button>
      ) : null}

      {currentStatus !== "BANNED" ? (
        <Button
          size="sm"
          variant="destructive"
          onClick={() => setBanOpen(true)}
          disabled={loading}
        >
          Ban Seller
        </Button>
      ) : null}

      <ConfirmDialog
        open={suspendOpen}
        onOpenChange={setSuspendOpen}
        title="Suspend Seller Account"
        description="Suspending hides this seller's storefront listings and disables all seller CRM operations immediately while preserving financial history."
        confirmLabel="Suspend Seller"
        requireReason
        reasonLabel="Suspension Reason *"
        reasonPlaceholder="Explain policy violation or compliance issue..."
        loading={loading}
        onConfirm={(reason) => callLifecycleEndpoint("suspend", reason)}
      />

      <ConfirmDialog
        open={banOpen}
        onOpenChange={setBanOpen}
        title="Permanently Ban Seller"
        description="Banning permanently revokes seller role permissions and storefront visibility. Existing order and financial records remain preserved for audit."
        confirmLabel="Confirm Permanent Ban"
        confirmVariant="destructive"
        requireReason
        reasonLabel="Ban Reason *"
        reasonPlaceholder="State mandatory reason for permanent ban..."
        loading={loading}
        onConfirm={(reason) => callLifecycleEndpoint("ban", reason)}
      />
    </div>
  );
}
