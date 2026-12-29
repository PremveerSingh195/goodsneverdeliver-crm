"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { useFieldArray, useForm, useWatch } from "react-hook-form";
import {
  ArrowDown,
  ArrowUp,
  Loader2,
  Plus,
  Star,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { ROUTES } from "@/constants/routes";
import {
  createSellerProductSchema,
  type CreateSellerProductInput,
} from "@/schemas/product.schema";
import {
  MediaUploader,
  type UploadedAsset,
} from "@/components/common/media-uploader";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input, Label, Textarea } from "@/components/ui/input";
import { SelectNative, Switch } from "@/components/ui/primitives";

interface TaxonomyOption {
  id: string;
  name: string;
}

export interface ProductInitialData {
  id: string;
  name: string;
  description: string;
  shortDescription: string | null;
  sku: string;
  categoryId: string;
  brandId: string | null;
  tags: string[];
  price: number;
  compareAtPrice: number | null;
  costPrice: number | null;
  stockQuantity: number;
  lowStockThreshold: number;
  status: string;
  seoTitle: string | null;
  seoDescription: string | null;
  shippingInfo: Record<string, unknown> | null;
  images: Array<{
    url: string;
    optimizedUrl: string;
    publicId: string;
    altText: string | null;
    sortOrder: number;
    isPrimary: boolean;
    variantId: string | null;
  }>;
  attributes: Array<{ name: string; value: string; sortOrder: number }>;
  variants: Array<{
    id: string;
    sku: string;
    name: string;
    color: string | null;
    size: string | null;
    price: number;
    compareAtPrice: number | null;
    stockQuantity: number;
    lowStockThreshold: number;
    imageUrl: string | null;
    imagePublicId: string | null;
    isActive: boolean;
  }>;
}

export function ProductForm({
  mode,
  categories,
  brands,
  initialProduct,
  requireModeration,
}: {
  mode: "create" | "edit";
  categories: TaxonomyOption[];
  brands: TaxonomyOption[];
  initialProduct?: ProductInitialData;
  requireModeration: boolean;
}) {
  const router = useRouter();
  const [tagsInput, setTagsInput] = useState(
    initialProduct?.tags.join(", ") ?? ""
  );
  const [submittingAction, setSubmittingAction] = useState<string | null>(null);

  const form = useForm<CreateSellerProductInput>({
    resolver: zodResolver(createSellerProductSchema) as never,
    defaultValues: {
      name: initialProduct?.name ?? "",
      description: initialProduct?.description ?? "",
      shortDescription: initialProduct?.shortDescription ?? "",
      sku: initialProduct?.sku ?? "",
      categoryId: initialProduct?.categoryId ?? categories[0]?.id ?? "",
      brandId: initialProduct?.brandId ?? null,
      tags: initialProduct?.tags ?? [],
      price: initialProduct?.price ?? 0,
      compareAtPrice: initialProduct?.compareAtPrice ?? null,
      costPrice: initialProduct?.costPrice ?? null,
      stockQuantity: initialProduct?.stockQuantity ?? 0,
      lowStockThreshold: initialProduct?.lowStockThreshold ?? 5,
      trackInventory: true,
      seoTitle: initialProduct?.seoTitle ?? "",
      seoDescription: initialProduct?.seoDescription ?? "",
      shippingInfo: {
        weightKg:
          typeof initialProduct?.shippingInfo?.weightKg === "number"
            ? initialProduct.shippingInfo.weightKg
            : undefined,
        dimensionsCm:
          typeof initialProduct?.shippingInfo?.dimensionsCm === "string"
            ? initialProduct.shippingInfo.dimensionsCm
            : "",
        dispatchDays:
          typeof initialProduct?.shippingInfo?.dispatchDays === "number"
            ? initialProduct.shippingInfo.dispatchDays
            : 2,
        freeShipping: Boolean(initialProduct?.shippingInfo?.freeShipping),
        shippingNote:
          typeof initialProduct?.shippingInfo?.shippingNote === "string"
            ? initialProduct.shippingInfo.shippingNote
            : "",
      },
      submissionAction: "SAVE_DRAFT",
      images: initialProduct?.images ?? [],
      attributes: initialProduct?.attributes ?? [],
      variants: initialProduct?.variants ?? [],
    },
  });

  const imagesArray = useFieldArray({ control: form.control, name: "images" });
  const attrsArray = useFieldArray({
    control: form.control,
    name: "attributes",
  });
  const variantsArray = useFieldArray({
    control: form.control,
    name: "variants",
  });

  function handleUploadedImage(asset: UploadedAsset) {
    const isFirst = imagesArray.fields.length === 0;
    imagesArray.append({
      url: asset.url,
      optimizedUrl: asset.optimizedUrl,
      publicId: asset.publicId,
      altText: form.getValues("name") || asset.fileName,
      sortOrder: imagesArray.fields.length,
      isPrimary: isFirst,
      variantId: null,
    });
  }

  function setPrimaryImage(index: number) {
    const current = form.getValues("images");
    form.setValue(
      "images",
      current.map((img, i) => ({ ...img, isPrimary: i === index }))
    );
  }

  function moveImage(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= imagesArray.fields.length) return;
    imagesArray.swap(index, target);
    const updated = form.getValues("images").map((img, idx) => ({
      ...img,
      sortOrder: idx,
    }));
    form.setValue("images", updated);
  }

  async function submitWithAction(
    action: "SAVE_DRAFT" | "SUBMIT_FOR_REVIEW" | "PUBLISH" | "ARCHIVE"
  ) {
    const parsedTags = tagsInput
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);
    form.setValue("tags", parsedTags);

    const valid = await form.trigger();
    if (!valid) {
      toast.error("Please fix the highlighted validation errors");
      return;
    }

    const values = form.getValues();
    setSubmittingAction(action);

    try {
      const endpoint =
        mode === "create"
          ? "/api/seller/products"
          : `/api/seller/products/${initialProduct!.id}`;
      const method = mode === "create" ? "POST" : "PATCH";

      const payload = {
        ...values,
        brandId: values.brandId || null,
        compareAtPrice: values.compareAtPrice || null,
        costPrice: values.costPrice ?? null,
        submissionAction: action,
      };

      const res = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(payload),
      });

      const json = (await res.json()) as {
        success: boolean;
        error?: string;
        data?: { id: string };
      };
      if (!res.ok || !json.success) {
        toast.error(json.error ?? "Failed to save product");
        return;
      }

      toast.success("Product saved successfully");
      router.push(ROUTES.sellerProducts);
      router.refresh();
    } finally {
      setSubmittingAction(null);
    }
  }

  const trackInventory = useWatch({
    control: form.control,
    name: "trackInventory",
  });
  const errors = form.formState.errors;
  const canPublishDirectly =
    mode === "edit" &&
    (!requireModeration ||
      initialProduct?.status === "APPROVED" ||
      initialProduct?.status === "PUBLISHED" ||
      initialProduct?.status === "ACTIVE");

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Basic Information</CardTitle>
          <CardDescription>
            Product title, SKU, taxonomy, and customer-facing descriptions.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="p-name">Product Name *</Label>
            <Input id="p-name" {...form.register("name")} />
            {errors.name ? (
              <p className="text-xs text-destructive">{errors.name.message}</p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="p-sku">Primary SKU *</Label>
            <Input id="p-sku" {...form.register("sku")} />
            {errors.sku ? (
              <p className="text-xs text-destructive">{errors.sku.message}</p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="p-cat">Category *</Label>
            <SelectNative id="p-cat" {...form.register("categoryId")}>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </SelectNative>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="p-brand">Brand</Label>
            <SelectNative id="p-brand" {...form.register("brandId")}>
              <option value="">No brand</option>
              {brands.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </SelectNative>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="p-tags">Tags (comma-separated)</Label>
            <Input
              id="p-tags"
              value={tagsInput}
              onChange={(e) => setTagsInput(e.target.value)}
              placeholder="wireless, audio, flagship"
            />
          </div>

          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="p-short">Short Description</Label>
            <Input id="p-short" {...form.register("shortDescription")} />
          </div>

          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="p-desc">Full Description *</Label>
            <Textarea id="p-desc" rows={4} {...form.register("description")} />
            {errors.description ? (
              <p className="text-xs text-destructive">
                {errors.description.message}
              </p>
            ) : null}
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Pricing</CardTitle>
            <CardDescription>
              Cost price remains strictly private to your seller workspace.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="p-price">Selling / Sale Price *</Label>
              <Input
                id="p-price"
                type="number"
                step="0.01"
                {...form.register("price")}
              />
              {errors.price ? (
                <p className="text-xs text-destructive">
                  {errors.price.message}
                </p>
              ) : null}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="p-compare">Regular / MRP</Label>
              <Input
                id="p-compare"
                type="number"
                step="0.01"
                {...form.register("compareAtPrice")}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="p-cost">Cost Price (Private)</Label>
              <Input
                id="p-cost"
                type="number"
                step="0.01"
                {...form.register("costPrice")}
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Inventory</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="p-stock">Stock Quantity</Label>
              <Input
                id="p-stock"
                type="number"
                min="0"
                disabled={mode === "edit"}
                {...form.register("stockQuantity")}
              />
              {mode === "edit" ? (
                <p className="text-[11px] text-muted-foreground">
                  Adjust live stock via Inventory.
                </p>
              ) : null}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="p-low">Low-Stock Threshold</Label>
              <Input
                id="p-low"
                type="number"
                min="0"
                {...form.register("lowStockThreshold")}
              />
            </div>
            <div className="flex items-center justify-between pt-4">
              <Label>Track Inventory</Label>
              <Switch
                checked={Boolean(trackInventory)}
                onCheckedChange={(v) => form.setValue("trackInventory", v)}
              />
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Product Images (Amazon S3)</CardTitle>
          <CardDescription>
            Upload main and gallery product images, reorder sequence, and mark
            the primary storefront photo.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <MediaUploader
            purpose="product"
            accept="image/*"
            label="Upload Product Image"
            onUploaded={handleUploadedImage}
            allowManualUrlFallback
          />

          {imagesArray.fields.length > 0 ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {imagesArray.fields.map((field, idx) => (
                <div
                  key={field.id}
                  className="flex items-center gap-3 rounded-lg border border-border p-2.5 bg-muted/20"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={field.optimizedUrl || field.url}
                    alt={field.altText ?? "Product"}
                    className="size-14 rounded-md object-cover border border-border shrink-0"
                  />
                  <div className="flex-1 min-w-0 text-xs">
                    <p className="font-medium truncate">
                      {field.isPrimary ? "Primary Image" : `Image #${idx + 1}`}
                    </p>
                    <div className="flex items-center gap-1 pt-1">
                      <Button
                        type="button"
                        size="icon-sm"
                        variant={field.isPrimary ? "default" : "ghost"}
                        onClick={() => setPrimaryImage(idx)}
                        title="Set as primary"
                      >
                        <Star className="size-3.5" />
                      </Button>
                      <Button
                        type="button"
                        size="icon-sm"
                        variant="ghost"
                        disabled={idx === 0}
                        onClick={() => moveImage(idx, -1)}
                      >
                        <ArrowUp className="size-3.5" />
                      </Button>
                      <Button
                        type="button"
                        size="icon-sm"
                        variant="ghost"
                        disabled={idx === imagesArray.fields.length - 1}
                        onClick={() => moveImage(idx, 1)}
                      >
                        <ArrowDown className="size-3.5" />
                      </Button>
                      <Button
                        type="button"
                        size="icon-sm"
                        variant="ghost"
                        onClick={() => imagesArray.remove(idx)}
                      >
                        <Trash2 className="size-3.5 text-destructive" />
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle>Product Variants</CardTitle>
            <CardDescription>
              Size, color, variant-specific price, SKU, stock, and variant image URL.
            </CardDescription>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() =>
              variantsArray.append({
                sku: `${form.getValues("sku") || "SKU"}-V${variantsArray.fields.length + 1}`,
                name: "",
                color: "",
                size: "",
                price: form.getValues("price") || 100,
                compareAtPrice: null,
                stockQuantity: 0,
                lowStockThreshold: 5,
                imageUrl: null,
                imagePublicId: null,
                isActive: true,
              })
            }
          >
            <Plus className="size-3.5" /> Add Variant
          </Button>
        </CardHeader>
        <CardContent className="space-y-3">
          {variantsArray.fields.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              No variants added. The product will use its base price and stock.
            </p>
          ) : (
            variantsArray.fields.map((v, idx) => (
              <div
                key={v.id}
                className="grid grid-cols-1 gap-3 sm:grid-cols-6 rounded-lg border border-border p-3 bg-muted/15"
              >
                <div className="space-y-1">
                  <Label>Name *</Label>
                  <Input
                    placeholder="Matte Black / L"
                    {...form.register(`variants.${idx}.name`)}
                  />
                </div>
                <div className="space-y-1">
                  <Label>Variant SKU *</Label>
                  <Input {...form.register(`variants.${idx}.sku`)} />
                </div>
                <div className="space-y-1">
                  <Label>Color</Label>
                  <Input {...form.register(`variants.${idx}.color`)} />
                </div>
                <div className="space-y-1">
                  <Label>Size</Label>
                  <Input {...form.register(`variants.${idx}.size`)} />
                </div>
                <div className="space-y-1">
                  <Label>Price *</Label>
                  <Input
                    type="number"
                    step="0.01"
                    {...form.register(`variants.${idx}.price`)}
                  />
                </div>
                <div className="flex items-end gap-2">
                  <div className="space-y-1 flex-1">
                    <Label>Stock</Label>
                    <Input
                      type="number"
                      min="0"
                      disabled={mode === "edit" && Boolean(v.sku)}
                      {...form.register(`variants.${idx}.stockQuantity`)}
                    />
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => variantsArray.remove(idx)}
                  >
                    <Trash2 className="size-4 text-destructive" />
                  </Button>
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Specifications</CardTitle>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                attrsArray.append({
                  name: "",
                  value: "",
                  sortOrder: attrsArray.fields.length,
                })
              }
            >
              <Plus className="size-3.5" /> Add Spec
            </Button>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {attrsArray.fields.map((a, idx) => (
              <div key={a.id} className="flex items-center gap-2">
                <Input
                  placeholder="Attribute (e.g. Material)"
                  {...form.register(`attributes.${idx}.name`)}
                />
                <Input
                  placeholder="Value (e.g. Aluminum)"
                  {...form.register(`attributes.${idx}.value`)}
                />
                <Button
                  type="button"
                  size="icon-sm"
                  variant="ghost"
                  onClick={() => attrsArray.remove(idx)}
                >
                  <Trash2 className="size-4 text-destructive" />
                </Button>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Shipping & SEO</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Weight (kg)</Label>
                <Input
                  type="number"
                  step="0.01"
                  {...form.register("shippingInfo.weightKg")}
                />
              </div>
              <div className="space-y-1">
                <Label>Dispatch SLA (days)</Label>
                <Input
                  type="number"
                  min="0"
                  {...form.register("shippingInfo.dispatchDays")}
                />
              </div>
            </div>
            <div className="space-y-1">
              <Label>SEO Title</Label>
              <Input {...form.register("seoTitle")} />
            </div>
            <div className="space-y-1">
              <Label>SEO Description</Label>
              <Textarea rows={2} {...form.register("seoDescription")} />
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="flex flex-wrap items-center justify-end gap-3 border-t border-border pt-4">
        <Button
          type="button"
          variant="outline"
          disabled={Boolean(submittingAction)}
          onClick={() => void submitWithAction("SAVE_DRAFT")}
        >
          {submittingAction === "SAVE_DRAFT" ? (
            <Loader2 className="size-4 animate-spin" />
          ) : null}
          Save as Draft
        </Button>

        <Button
          type="button"
          variant="secondary"
          disabled={Boolean(submittingAction)}
          onClick={() => void submitWithAction("SUBMIT_FOR_REVIEW")}
        >
          {submittingAction === "SUBMIT_FOR_REVIEW" ? (
            <Loader2 className="size-4 animate-spin" />
          ) : null}
          {requireModeration ? "Submit for Approval" : "Approve Listing"}
        </Button>

        {canPublishDirectly ? (
          <Button
            type="button"
            disabled={Boolean(submittingAction)}
            onClick={() => void submitWithAction("PUBLISH")}
          >
            {submittingAction === "PUBLISH" ? (
              <Loader2 className="size-4 animate-spin" />
            ) : null}
            Publish to Storefront
          </Button>
        ) : null}
      </div>
    </div>
  );
}
