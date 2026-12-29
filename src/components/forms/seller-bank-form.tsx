"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Lock } from "lucide-react";
import { toast } from "sonner";
import { updatePayoutBankSettingsAction } from "@/actions/crm.actions";
import {
  updatePayoutBankSettingsSchema,
  type UpdatePayoutBankSettingsInput,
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
import { SelectNative } from "@/components/ui/primitives";

export function SellerBankSettingsForm({
  initialBank,
  maskedAccountNumber,
  maskedRoutingCode,
}: {
  initialBank: {
    bankAccountHolder: string;
    bankName: string;
    payoutSchedule: "WEEKLY" | "BIWEEKLY" | "MONTHLY";
  };
  maskedAccountNumber: string | null;
  maskedRoutingCode: string | null;
}) {
  const form = useForm<UpdatePayoutBankSettingsInput>({
    resolver: zodResolver(updatePayoutBankSettingsSchema) as never,
    defaultValues: {
      bankAccountHolder: initialBank.bankAccountHolder,
      bankName: initialBank.bankName,
      accountNumber: "",
      routingCode: "",
      upiId: "",
      payoutSchedule: initialBank.payoutSchedule,
    },
  });

  async function onSubmit(values: UpdatePayoutBankSettingsInput) {
    const payload = {
      ...values,
      accountNumber: values.accountNumber?.trim() || undefined,
      routingCode: values.routingCode?.trim() || undefined,
      upiId: values.upiId?.trim() || undefined,
    };
    const res = await updatePayoutBankSettingsAction(payload);
    if (!res.success) {
      toast.error(res.error);
      return;
    }
    toast.success(res.message);
    form.setValue("accountNumber", "");
    form.setValue("routingCode", "");
    form.setValue("upiId", "");
  }

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6 max-w-2xl">
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Lock className="size-4 text-emerald-700" />
            <CardTitle className="text-sm font-semibold">
              Encrypted Payout Bank Information
            </CardTitle>
          </div>
          <CardDescription>
            Account numbers, IFSC/routing codes, and UPI IDs are encrypted with
            AES-256-GCM before storage and never returned unmasked.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {maskedAccountNumber ? (
            <div className="rounded-md bg-muted/50 border border-border p-3 text-xs space-y-1">
              <p>
                <strong>Saved Account:</strong> {maskedAccountNumber}
              </p>
              {maskedRoutingCode ? (
                <p>
                  <strong>Saved Routing / IFSC:</strong> {maskedRoutingCode}
                </p>
              ) : null}
            </div>
          ) : null}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Account Holder Name *</Label>
              <Input {...form.register("bankAccountHolder")} />
            </div>
            <div className="space-y-1.5">
              <Label>Bank Name *</Label>
              <Input {...form.register("bankName")} />
            </div>
            <div className="space-y-1.5">
              <Label>
                New Account Number{" "}
                {maskedAccountNumber ? "(leave blank to keep)" : "*"}
              </Label>
              <Input
                type="password"
                autoComplete="off"
                {...form.register("accountNumber")}
              />
            </div>
            <div className="space-y-1.5">
              <Label>
                IFSC / Routing Code{" "}
                {maskedRoutingCode ? "(leave blank to keep)" : "*"}
              </Label>
              <Input
                autoComplete="off"
                {...form.register("routingCode")}
              />
            </div>
            <div className="space-y-1.5">
              <Label>UPI ID (optional)</Label>
              <Input placeholder="store@upi" {...form.register("upiId")} />
            </div>
            <div className="space-y-1.5">
              <Label>Payout Schedule</Label>
              <SelectNative {...form.register("payoutSchedule")}>
                <option value="WEEKLY">Weekly</option>
                <option value="BIWEEKLY">Bi-Weekly</option>
                <option value="MONTHLY">Monthly</option>
              </SelectNative>
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <Button type="submit" disabled={form.formState.isSubmitting}>
              {form.formState.isSubmitting
                ? "Encrypting & Saving..."
                : "Save Payout Settings"}
            </Button>
          </div>
        </CardContent>
      </Card>
    </form>
  );
}
