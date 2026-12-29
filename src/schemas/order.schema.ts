import { z } from "zod";

export const updateSellerOrderStatusSchema = z.object({
  status: z.enum([
    "ACCEPTED",
    "PROCESSING",
    "READY_TO_SHIP",
    "SHIPPED",
    "DELIVERED",
    "CANCELLATION_REQUESTED",
  ]),
  trackingNumber: z.string().trim().max(100).optional(),
  carrier: z.string().trim().max(100).optional(),
  note: z.string().trim().max(500).optional(),
});

export const sellerOrderQuerySchema = z.object({
  search: z.string().trim().max(120).optional(),
  status: z
    .enum([
      "PENDING",
      "ACCEPTED",
      "PROCESSING",
      "READY_TO_SHIP",
      "SHIPPED",
      "DELIVERED",
      "CANCELLATION_REQUESTED",
      "CANCELLED",
    ])
    .optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const sellerSalesQuerySchema = z.object({
  search: z.string().trim().max(120).optional(),
  productId: z.string().uuid().optional(),
  from: z.string().optional(),
  to: z.string().optional(),
  sort: z.enum(["newest", "gross_desc", "net_desc"]).default("newest"),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export type UpdateSellerOrderStatusInput = z.infer<
  typeof updateSellerOrderStatusSchema
>;
export type SellerOrderQuery = z.infer<typeof sellerOrderQuerySchema>;
export type SellerSalesQuery = z.infer<typeof sellerSalesQuerySchema>;
