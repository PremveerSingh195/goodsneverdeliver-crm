import { z } from "zod";

export const updateSellerProfileSchema = z.object({
  contactName: z.string().trim().min(2).max(120),
  contactEmail: z.string().trim().email().toLowerCase(),
  contactPhone: z.string().trim().min(7).max(20),
  businessName: z.string().trim().min(2).max(160),
  businessType: z.string().trim().min(2).max(80),
  businessRegistrationNumber: z.string().trim().max(100).nullable().optional(),
  taxId: z.string().trim().max(100).nullable().optional(),
  addressLine1: z.string().trim().min(3).max(250),
  addressLine2: z.string().trim().max(250).nullable().optional(),
  city: z.string().trim().min(2).max(80),
  state: z.string().trim().min(2).max(80),
  postalCode: z.string().trim().min(3).max(20),
  country: z.string().trim().min(2).max(80),
});

export const updateSellerStoreSchema = z.object({
  storeName: z.string().trim().min(2).max(120),
  storeSlug: z
    .string()
    .trim()
    .min(2)
    .max(140)
    .regex(/^[a-z0-9-]+$/, "Slug must contain lowercase letters, numbers, or hyphens"),
  description: z.string().trim().max(2000).nullable().optional(),
  logoUrl: z.string().url().nullable().optional(),
  logoPublicId: z.string().max(300).nullable().optional(),
  bannerUrl: z.string().url().nullable().optional(),
  bannerPublicId: z.string().max(300).nullable().optional(),
  supportEmail: z.string().trim().email().nullable().optional(),
  supportPhone: z.string().trim().max(20).nullable().optional(),
  returnPolicy: z.string().trim().max(3000).nullable().optional(),
  shippingPolicy: z.string().trim().max(3000).nullable().optional(),
  socialLinks: z
    .object({
      website: z.string().url().or(z.literal("")).optional(),
      instagram: z.string().max(160).optional(),
      twitter: z.string().max(160).optional(),
      facebook: z.string().max(160).optional(),
    })
    .optional(),
});

export const updatePayoutBankSettingsSchema = z.object({
  bankAccountHolder: z.string().trim().min(2).max(120),
  bankName: z.string().trim().min(2).max(120),
  accountNumber: z
    .string()
    .trim()
    .min(6, "Account number must be at least 6 characters")
    .max(34)
    .optional(),
  routingCode: z
    .string()
    .trim()
    .min(4, "IFSC/Routing code is required")
    .max(20)
    .optional(),
  upiId: z.string().trim().max(100).optional(),
  payoutSchedule: z.enum(["WEEKLY", "BIWEEKLY", "MONTHLY"]).default("WEEKLY"),
});

export const adminSellerStatusActionSchema = z.object({
  reason: z.string().trim().min(5, "A clear reason is required").max(1000),
});

export const adminUpdateSellerSchema = z.object({
  commissionRateOverride: z.coerce.number().min(0).max(50).nullable().optional(),
  verificationStatus: z.enum(["PENDING", "VERIFIED", "REJECTED"]).optional(),
  contactName: z.string().trim().min(2).max(120).optional(),
  contactEmail: z.string().trim().email().optional(),
  contactPhone: z.string().trim().min(7).max(20).optional(),
  businessName: z.string().trim().min(2).max(160).optional(),
  storeName: z.string().trim().min(2).max(120).optional(),
});

export const adminPlatformSettingsSchema = z.object({
  defaultCommissionPct: z.coerce.number().min(0).max(50),
  requireProductModeration: z.boolean(),
  requireTaxIdForApplication: z.boolean(),
  requireVerificationDocs: z.boolean(),
  allowSellerDirectReturnDecision: z.boolean(),
  allowSellerDirectCancelRequest: z.boolean(),
  returnWindowDays: z.coerce.number().int().min(1).max(90),
  refundProcessingDays: z.coerce.number().int().min(1).max(30),
  sellerEmailNotificationsEnabled: z.boolean(),
  sellerLowStockNotifications: z.boolean(),
});

export type UpdateSellerProfileInput = z.infer<typeof updateSellerProfileSchema>;
export type UpdateSellerStoreInput = z.infer<typeof updateSellerStoreSchema>;
export type UpdatePayoutBankSettingsInput = z.infer<
  typeof updatePayoutBankSettingsSchema
>;
export type AdminSellerStatusActionInput = z.infer<
  typeof adminSellerStatusActionSchema
>;
export type AdminUpdateSellerInput = z.infer<typeof adminUpdateSellerSchema>;
export type AdminPlatformSettingsInput = z.infer<
  typeof adminPlatformSettingsSchema
>;
