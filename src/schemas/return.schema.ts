import { z } from "zod";

export const sellerReturnActionSchema = z.object({
  status: z.enum([
    "UNDER_REVIEW",
    "APPROVED",
    "REJECTED",
    "PICKUP_SCHEDULED",
    "RECEIVED",
    "COMPLETED",
  ]),
  note: z.string().trim().max(1000).optional(),
  restockInventory: z.boolean().optional(),
});

export const adminReturnOverrideSchema = z.object({
  status: z.enum([
    "UNDER_REVIEW",
    "APPROVED",
    "REJECTED",
    "PICKUP_SCHEDULED",
    "RECEIVED",
    "COMPLETED",
  ]),
  overrideNote: z.string().trim().min(3, "Override note is required").max(1000),
  restockInventory: z.boolean().optional(),
});

export const addReturnCommentSchema = z.object({
  comment: z.string().trim().min(2, "Comment cannot be empty").max(1500),
});

export const returnListQuerySchema = z.object({
  status: z
    .enum([
      "REQUESTED",
      "UNDER_REVIEW",
      "APPROVED",
      "REJECTED",
      "PICKUP_SCHEDULED",
      "RECEIVED",
      "COMPLETED",
    ])
    .optional(),
  search: z.string().trim().max(120).optional(),
  sellerId: z.string().uuid().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export type SellerReturnActionInput = z.infer<typeof sellerReturnActionSchema>;
export type AdminReturnOverrideInput = z.infer<typeof adminReturnOverrideSchema>;
export type AddReturnCommentInput = z.infer<typeof addReturnCommentSchema>;
export type ReturnListQuery = z.infer<typeof returnListQuerySchema>;
