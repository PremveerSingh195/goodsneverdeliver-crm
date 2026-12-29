import { z } from "zod";

export const sellerRefundResponseSchema = z.object({
  response: z.string().trim().min(3, "Response is required").max(1000),
  recommendedAction: z.enum(["ENDORSE", "DISPUTE"]).optional(),
});

export const adminRefundProcessSchema = z.object({
  action: z.enum(["MARK_UNDER_REVIEW", "APPROVE_AND_REFUND", "REJECT"]),
  adminNote: z.string().trim().max(1000).optional(),
  amount: z.coerce.number().positive().optional(),
});

export const refundListQuerySchema = z.object({
  status: z
    .enum([
      "REQUESTED",
      "UNDER_REVIEW",
      "APPROVED",
      "PROCESSING",
      "COMPLETED",
      "FAILED",
      "REJECTED",
    ])
    .optional(),
  search: z.string().trim().max(120).optional(),
  sellerId: z.string().uuid().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export type SellerRefundResponseInput = z.infer<
  typeof sellerRefundResponseSchema
>;
export type AdminRefundProcessInput = z.infer<typeof adminRefundProcessSchema>;
export type RefundListQuery = z.infer<typeof refundListQuerySchema>;
