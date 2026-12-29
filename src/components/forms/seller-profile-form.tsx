"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { updateSellerProfileAction } from "@/actions/crm.actions";
import {
  updateSellerProfileSchema,
  type UpdateSellerProfileInput,
} from "@/schemas/seller.schema";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";

export function SellerProfileForm({
  initialData,
}: {
  initialData: UpdateSellerProfileInput;
}) {
  const form = useForm<UpdateSellerProfileInput>({
    resolver: zodResolver(updateSellerProfileSchema),
    defaultValues: initialData,
  });

  async function onSubmit(values: UpdateSellerProfileInput) {
    const res = await updateSellerProfileAction(values);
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
          <CardTitle className="text-sm font-semibold">
            Contact & Legal Business Details
          </CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label>Contact Name</Label>
            <Input {...form.register("contactName")} />
          </div>
          <div className="space-y-1.5">
            <Label>Contact Email</Label>
            <Input type="email" {...form.register("contactEmail")} />
          </div>
          <div className="space-y-1.5">
            <Label>Contact Phone</Label>
            <Input {...form.register("contactPhone")} />
          </div>
          <div className="space-y-1.5">
            <Label>Legal Business Name</Label>
            <Input {...form.register("businessName")} />
          </div>
          <div className="space-y-1.5">
            <Label>Business Type</Label>
            <Input {...form.register("businessType")} />
          </div>
          <div className="space-y-1.5">
            <Label>Business Reg Number</Label>
            <Input {...form.register("businessRegistrationNumber")} />
          </div>
          <div className="space-y-1.5">
            <Label>Tax ID</Label>
            <Input {...form.register("taxId")} />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label>Address Line 1</Label>
            <Input {...form.register("addressLine1")} />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label>Address Line 2</Label>
            <Input {...form.register("addressLine2")} />
          </div>
          <div className="space-y-1.5">
            <Label>City</Label>
            <Input {...form.register("city")} />
          </div>
          <div className="space-y-1.5">
            <Label>State</Label>
            <Input {...form.register("state")} />
          </div>
          <div className="space-y-1.5">
            <Label>Postal Code</Label>
            <Input {...form.register("postalCode")} />
          </div>
          <div className="space-y-1.5">
            <Label>Country</Label>
            <Input {...form.register("country")} />
          </div>
        </CardContent>
      </Card>

      <div className="flex justify-end">
        <Button type="submit" disabled={form.formState.isSubmitting}>
          {form.formState.isSubmitting ? "Saving..." : "Save Business Profile"}
        </Button>
      </div>
    </form>
  );
}
