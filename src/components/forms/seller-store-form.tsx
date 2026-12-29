"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";
import { ExternalLink } from "lucide-react";
import { toast } from "sonner";
import { updateSellerStoreAction } from "@/actions/crm.actions";
import { publicEnv } from "@/lib/env";
import {
  updateSellerStoreSchema,
  type UpdateSellerStoreInput,
} from "@/schemas/seller.schema";
import { MediaUploader } from "@/components/common/media-uploader";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label, Textarea } from "@/components/ui/input";

export function SellerStoreForm({
  initialStore,
}: {
  initialStore: UpdateSellerStoreInput;
}) {
  const form = useForm<UpdateSellerStoreInput>({
    resolver: zodResolver(updateSellerStoreSchema),
    defaultValues: initialStore,
  });

  const logoUrl = useWatch({ control: form.control, name: "logoUrl" });
  const bannerUrl = useWatch({ control: form.control, name: "bannerUrl" });
  const storeSlug = useWatch({ control: form.control, name: "storeSlug" });

  async function onSubmit(values: UpdateSellerStoreInput) {
    const res = await updateSellerStoreAction(values);
    if (!res.success) {
      toast.error(res.error);
      return;
    }
    toast.success(res.message);
  }

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6 max-w-3xl">
      <div className="flex justify-end">
        <Button type="button" variant="outline" size="sm" asChild>
          <a
            href={`${publicEnv.storefrontUrl}/products?seller=${encodeURIComponent(storeSlug)}`}
            target="_blank"
            rel="noreferrer"
          >
            <ExternalLink className="size-3.5" />
            Preview Store on Main Storefront
          </a>
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-sm font-semibold">
            Store Identity & Branding
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Store Name *</Label>
              <Input {...form.register("storeName")} />
            </div>
            <div className="space-y-1.5">
              <Label>Store Slug *</Label>
              <Input {...form.register("storeSlug")} />
            </div>
            <div className="space-y-1.5">
              <Label>Support Email</Label>
              <Input type="email" {...form.register("supportEmail")} />
            </div>
            <div className="space-y-1.5">
              <Label>Support Phone</Label>
              <Input {...form.register("supportPhone")} />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>Store Description</Label>
            <Textarea rows={3} {...form.register("description")} />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-2 rounded-lg border border-border p-3">
              <Label>Store Logo</Label>
              {logoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={logoUrl}
                  alt="Logo"
                  className="size-16 rounded-md object-cover border border-border"
                />
              ) : null}
              <MediaUploader
                purpose="store-logo"
                accept="image/*"
                label="Upload Logo"
                allowManualUrlFallback
                onUploaded={(asset) => {
                  form.setValue("logoUrl", asset.optimizedUrl || asset.url);
                  form.setValue("logoPublicId", asset.publicId);
                }}
              />
            </div>

            <div className="space-y-2 rounded-lg border border-border p-3">
              <Label>Store Banner</Label>
              {bannerUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={bannerUrl}
                  alt="Banner"
                  className="h-16 w-full rounded-md object-cover border border-border"
                />
              ) : null}
              <MediaUploader
                purpose="store-banner"
                accept="image/*"
                label="Upload Banner"
                allowManualUrlFallback
                onUploaded={(asset) => {
                  form.setValue("bannerUrl", asset.optimizedUrl || asset.url);
                  form.setValue("bannerPublicId", asset.publicId);
                }}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-sm font-semibold">
            Policies & Social Links
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <Label>Return Policy</Label>
            <Textarea rows={2} {...form.register("returnPolicy")} />
          </div>
          <div className="space-y-1.5">
            <Label>Shipping Information</Label>
            <Textarea rows={2} {...form.register("shippingPolicy")} />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label>Website URL</Label>
              <Input
                placeholder="https://brand.com"
                {...form.register("socialLinks.website")}
              />
            </div>
            <div className="space-y-1">
              <Label>Instagram Handle</Label>
              <Input
                placeholder="@yourstore"
                {...form.register("socialLinks.instagram")}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="flex justify-end">
        <Button type="submit" disabled={form.formState.isSubmitting}>
          {form.formState.isSubmitting ? "Saving..." : "Save Store Settings"}
        </Button>
      </div>
    </form>
  );
}
