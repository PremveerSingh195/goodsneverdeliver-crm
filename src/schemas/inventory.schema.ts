import { z } from "zod";

export const adjustInventorySchema = z.object({
  productId: z.string().uuid(),
  variantId: z.string().uuid().nullable().optional(),
  quantityDelta: z.coerce
    .number()
    .int()
    .refine((n) => n !== 0, "Adjustment quantity cannot be zero"),
  type: z.enum(["RESTOCK", "ADJUSTMENT"]).default("ADJUSTMENT"),
  reason: z.string().trim().min(2, "Reason is required").max(255),
});

export const inventoryQuerySchema = z.object({
  search: z.string().trim().max(120).optional(),
  stockState: z.enum(["all", "low", "out"]).default("all"),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export type AdjustInventoryInput = z.infer<typeof adjustInventorySchema>;
export type InventoryQueryInput = z.infer<typeof inventoryQuerySchema>;
