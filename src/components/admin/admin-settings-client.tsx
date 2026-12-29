"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { adminUpdatePlatformSettingsAction } from "@/actions/crm.actions";
import {
  adminPlatformSettingsSchema,
  type AdminPlatformSettingsInput,
} from "@/schemas/seller.schema";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { Switch } from "@/components/ui/primitives";

export function AdminSettingsClient({
  initialSettings,
}: {
  initialSettings: AdminPlatformSettingsInput;
}) {
  const form = useForm<AdminPlatformSettingsInput>({
    resolver: zodResolver(adminPlatformSettingsSchema) as never,
    defaultValues: initialSettings,
  });

  const values = useWatch({ control: form.control });

  async function onSubmit(data: AdminPlatformSettingsInput) {
    const res = await adminUpdatePlatformSettingsAction(data);
    if (!res.success) {
      toast.error(res.error);
      return;
    }
    toast.success(res.message);
  }

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6 max-w-3xl">
      <Card>
        <CardHeader>
          <CardTitle>Commission & Policy Windows</CardTitle>
          <CardDescription>
            Platform-wide defaults for marketplace fees, return windows, and
            refund timelines.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="space-y-1.5">
            <Label htmlFor="defaultCommissionPct">
              Default Commission (%)
            </Label>
            <Input
              id="defaultCommissionPct"
              type="number"
              step="0.5"
              min="0"
              max="50"
              {...form.register("defaultCommissionPct")}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="returnWindowDays">Return Window (days)</Label>
            <Input
              id="returnWindowDays"
              type="number"
              min="1"
              max="90"
              {...form.register("returnWindowDays")}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="refundProcessingDays">
              Refund Processing SLA (days)
            </Label>
            <Input
              id="refundProcessingDays"
              type="number"
              min="1"
              max="30"
              {...form.register("refundProcessingDays")}
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Moderation, Onboarding & Permissions</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {(
            [
              [
                "requireProductModeration",
                "Require Admin Product Approval",
                "Sellers must submit new products for review before publishing to the storefront.",
              ],
              [
                "requireTaxIdForApplication",
                "Require Tax ID on Seller Applications",
                "Enforce tax identification number during public onboarding.",
              ],
              [
                "requireVerificationDocs",
                "Require Verification Documents",
                "Require at least one uploaded verification file when applying.",
              ],
              [
                "allowSellerDirectReturnDecision",
                "Allow Seller Direct Return Decisions",
                "Permits approved sellers to approve or reject return requests directly.",
              ],
              [
                "allowSellerDirectCancelRequest",
                "Allow Seller Order Cancellation Requests",
                "Permits sellers to submit order cancellation requests where eligible.",
              ],
              [
                "sellerEmailNotificationsEnabled",
                "Seller Transactional Emails",
                "Send Resend/BullMQ email notifications for key seller events.",
              ],
              [
                "sellerLowStockNotifications",
                "Seller Low-Stock Alerts",
                "Automatically generate low-stock alerts when inventory falls below threshold.",
              ],
            ] as const
          ).map(([key, title, desc]) => (
            <div
              key={key}
              className="flex items-center justify-between gap-4 rounded-lg border border-border p-3.5"
            >
              <div>
                <p className="text-sm font-medium">{title}</p>
                <p className="text-xs text-muted-foreground">{desc}</p>
              </div>
              <Switch
                checked={Boolean(values[key])}
                onCheckedChange={(next) => form.setValue(key, next)}
              />
            </div>
          ))}
        </CardContent>
      </Card>

      <div className="flex justify-end">
        <Button type="submit" disabled={form.formState.isSubmitting}>
          {form.formState.isSubmitting ? "Saving..." : "Save Platform Settings"}
        </Button>
      </div>
    </form>
  );
}
