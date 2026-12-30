import { z } from "zod";

export const verificationDocumentInputSchema = z.object({
  documentType: z.enum([
    "GOVERNMENT_ID",
    "BUSINESS_REGISTRATION",
    "TAX_CERTIFICATE",
    "BANK_PROOF",
    "OTHER",
  ]),
  title: z.string().trim().min(2).max(120),
  fileName: z.string().trim().min(1).max(255),
  mimeType: z.string().trim().min(3).max(100),
  fileSize: z.coerce.number().int().min(1).max(5 * 1024 * 1024),
  fileUrl: z.string().url("Valid document URL is required"),
  publicId: z.string().trim().min(1).max(300),
});

export const submitSellerApplicationSchema = z
  .object({
    // Personal Information
    fullName: z.string().trim().min(2, "Full name is required").max(120),
    email: z.string().trim().email("Valid email address is required").toLowerCase(),
    phone: z.string().trim().min(7, "Valid phone number is required").max(20),
    password: z
      .string()
      .min(8, "Password must be at least 8 characters")
      .max(128, "Password must be at most 128 characters")
      .optional()
      .or(z.literal("")),
    confirmPassword: z.string().optional().or(z.literal("")),
    existingCustomerId: z.string().trim().max(100).optional(),

    // Business Information
    businessName: z.string().trim().min(2, "Business name is required").max(160),
    storeName: z.string().trim().min(2, "Store name is required").max(120),
    businessType: z.string().trim().min(2, "Business type is required").max(80),
    businessDescription: z
      .string()
      .trim()
      .min(20, "Provide at least 20 characters describing your business")
      .max(2000),
    businessEmail: z.string().trim().email("Valid business email is required").toLowerCase(),
    businessPhone: z.string().trim().min(7, "Valid business phone is required").max(20),
    businessAddress: z.string().trim().min(5, "Business address is required").max(300),
    country: z.string().trim().min(2, "Country is required").max(80),
    state: z.string().trim().min(2, "State/Province is required").max(80),
    city: z.string().trim().min(2, "City is required").max(80),
    postalCode: z.string().trim().min(3, "Postal code is required").max(20),

    // Verification Information
    businessRegistrationNumber: z.string().trim().max(100).optional(),
    taxId: z.string().trim().max(100).optional(),
    additionalInfo: z.string().trim().max(2000).optional(),
    documents: z.array(verificationDocumentInputSchema).max(6).default([]),
  })
  .superRefine((data, ctx) => {
    const pw = data.password?.trim() ?? "";
    const confirm = data.confirmPassword?.trim() ?? "";
    if (pw && confirm && pw !== confirm) {
      ctx.addIssue({
        code: "custom",
        path: ["confirmPassword"],
        message: "Passwords do not match",
      });
    }
  });

export const applicationStatusLookupSchema = z.object({
  applicationNumber: z.string().trim().min(4).max(60),
  email: z.string().trim().email().toLowerCase(),
});

export const adminReviewApplicationSchema = z.object({
  action: z.enum(["MARK_UNDER_REVIEW", "APPROVE", "REJECT"]),
  internalNotes: z.string().trim().max(2000).optional(),
  rejectionReason: z.string().trim().max(1000).optional(),
  commissionRateOverride: z.coerce.number().min(0).max(50).nullable().optional(),
});

export const adminListApplicationsQuerySchema = z.object({
  status: z
    .enum(["PENDING", "UNDER_REVIEW", "APPROVED", "REJECTED"])
    .optional(),
  search: z.string().trim().max(120).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export type SubmitSellerApplicationInput = z.infer<
  typeof submitSellerApplicationSchema
>;
export type AdminReviewApplicationInput = z.infer<
  typeof adminReviewApplicationSchema
>;
export type AdminListApplicationsQuery = z.infer<
  typeof adminListApplicationsQuerySchema
>;
