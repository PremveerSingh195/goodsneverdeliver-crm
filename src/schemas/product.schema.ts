import { z } from "zod";

export const productVariantInputSchema = z.object({
  id: z.string().uuid().optional(),
  sku: z.string().trim().min(2).max(100),
  name: z.string().trim().min(1).max(120),
  color: z.string().trim().max(60).nullable().optional(),
  size: z.string().trim().max(60).nullable().optional(),
  price: z.coerce.number().positive("Variant price must be greater than 0"),
  compareAtPrice: z.coerce.number().positive().nullable().optional(),
  stockQuantity: z.coerce.number().int().min(0).default(0),
  lowStockThreshold: z.coerce.number().int().min(0).default(5),
  imageUrl: z.string().url().nullable().optional(),
  imagePublicId: z.string().max(300).nullable().optional(),
  isActive: z.boolean().default(true),
});

export const productAttributeInputSchema = z.object({
  name: z.string().trim().min(1).max(80),
  value: z.string().trim().min(1).max(255),
  sortOrder: z.coerce.number().int().min(0).default(0),
});

export const productImageInputSchema = z.object({
  url: z.string().url(),
  optimizedUrl: z.string().url(),
  publicId: z.string().min(1).max(300),
  altText: z.string().max(200).nullable().optional(),
  sortOrder: z.coerce.number().int().min(0).default(0),
  isPrimary: z.boolean().default(false),
  variantId: z.string().uuid().nullable().optional(),
});

export const shippingInfoSchema = z.object({
  weightKg: z.coerce.number().min(0).max(500).optional(),
  dimensionsCm: z.string().trim().max(80).optional(),
  dispatchDays: z.coerce.number().int().min(0).max(60).optional(),
  freeShipping: z.boolean().optional(),
  shippingNote: z.string().trim().max(300).optional(),
});

export const createSellerProductSchema = z.object({
  name: z.string().trim().min(2, "Product name is required").max(200),
  description: z.string().trim().min(10, "Description must be at least 10 characters").max(15000),
  shortDescription: z.string().trim().max(500).optional(),
  sku: z.string().trim().min(2, "SKU is required").max(100),
  categoryId: z.string().uuid("Select a valid category"),
  brandId: z.string().uuid().nullable().optional(),
  tags: z.array(z.string().trim().min(1).max(40)).max(20).default([]),
  price: z.coerce.number().positive("Regular price must be greater than 0"),
  compareAtPrice: z.coerce.number().positive().nullable().optional(),
  costPrice: z.coerce.number().nonnegative().nullable().optional(),
  stockQuantity: z.coerce.number().int().min(0).default(0),
  lowStockThreshold: z.coerce.number().int().min(0).default(5),
  trackInventory: z.boolean().default(true),
  seoTitle: z.string().trim().max(160).optional(),
  seoDescription: z.string().trim().max(320).optional(),
  shippingInfo: shippingInfoSchema.optional(),
  submissionAction: z.enum(["SAVE_DRAFT", "SUBMIT_FOR_REVIEW"]).default("SAVE_DRAFT"),
  images: z.array(productImageInputSchema).max(12).default([]),
  attributes: z.array(productAttributeInputSchema).max(30).default([]),
  variants: z.array(productVariantInputSchema).max(50).default([]),
});

export const updateSellerProductSchema = createSellerProductSchema
  .omit({ submissionAction: true })
  .partial()
  .extend({
    submissionAction: z
      .enum(["KEEP_CURRENT", "SAVE_DRAFT", "SUBMIT_FOR_REVIEW", "PUBLISH", "ARCHIVE"])
      .optional(),
  });

export const sellerProductListQuerySchema = z.object({
  search: z.string().trim().max(120).optional(),
  status: z
    .enum([
      "DRAFT",
      "PENDING_REVIEW",
      "APPROVED",
      "REJECTED",
      "PUBLISHED",
      "ACTIVE",
      "ARCHIVED",
    ])
    .optional(),
  categoryId: z.string().uuid().optional(),
  sort: z
    .enum(["newest", "price_asc", "price_desc", "stock_asc", "best_selling"])
    .default("newest"),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const bulkProductActionSchema = z.object({
  productIds: z.array(z.string().uuid()).min(1).max(50),
  action: z.enum(["SUBMIT_FOR_REVIEW", "PUBLISH", "ARCHIVE"]),
});

export const adminModerateProductSchema = z.object({
  action: z.enum(["APPROVE", "REJECT", "UNPUBLISH", "ARCHIVE"]),
  reason: z.string().trim().max(1000).optional(),
  note: z.string().trim().max(1000).optional(),
});

export type CreateSellerProductInput = z.infer<typeof createSellerProductSchema>;
export type UpdateSellerProductInput = z.infer<typeof updateSellerProductSchema>;
export type SellerProductListQuery = z.infer<typeof sellerProductListQuerySchema>;
export type BulkProductActionInput = z.infer<typeof bulkProductActionSchema>;
export type AdminModerateProductInput = z.infer<typeof adminModerateProductSchema>;
