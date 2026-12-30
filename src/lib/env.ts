import { z } from "zod";

export const publicEnv = {
  appUrl: process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3001",
  storefrontUrl:
    process.env.NEXT_PUBLIC_STOREFRONT_URL ?? "http://localhost:3000",
  backendApiUrl:
    process.env.NEXT_PUBLIC_BACKEND_API_URL ?? "http://localhost:5001",
} as const;

const optionalString = z
  .string()
  .optional()
  .transform((val) => (val && val.trim().length > 0 ? val.trim() : undefined));

const serverEnvSchema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  TEST_DATABASE_URL: optionalString,
  REDIS_URL: z.string().default("redis://localhost:6379"),
  BETTER_AUTH_SECRET: z
    .string()
    .min(32, "BETTER_AUTH_SECRET must be at least 32 characters"),
  BETTER_AUTH_URL: z.string().url().default("http://localhost:3001"),
  COOKIE_DOMAIN: optionalString,
  TRUSTED_ORIGINS: z
    .string()
    .default("http://localhost:3000,http://localhost:3001,http://localhost:5001"),
  AWS_REGION: optionalString,
  AWS_ACCESS_KEY_ID: optionalString,
  AWS_SECRET_ACCESS_KEY: optionalString,
  AWS_S3_BUCKET: optionalString,
  AWS_S3_PUBLIC_BASE_URL: z.preprocess(
    (val) =>
      typeof val === "string" && val.trim().length > 0
        ? val.trim().replace(/\/+$/, "")
        : undefined,
    z.string().url().optional()
  ),
  S3_UPLOAD_PREFIX: z.string().default("ecommerce/crm"),
  BACKEND_INTERNAL_URL: z.string().url().default("http://localhost:5001"),
  RAZORPAY_KEY_ID: optionalString,
  RAZORPAY_KEY_SECRET: optionalString,
  RAZORPAY_WEBHOOK_SECRET: optionalString,
  DEFAULT_CURRENCY: z.string().length(3).default("INR"),
  RESEND_API_KEY: optionalString,
  EMAIL_FROM: z
    .string()
    .default("GoodsNeverDeliver <onboarding@resend.dev>"),
  PLATFORM_ADMIN_EMAIL: optionalString,
  PLATFORM_ADMIN_PASSWORD: optionalString,
  PLATFORM_ADMIN_NAME: optionalString,
  LOG_LEVEL: z
    .enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"])
    .default("info"),
});

let cachedServerEnv: ReturnType<typeof parseServerEnv> | null = null;

function parseServerEnv() {
  if (typeof window !== "undefined") {
    throw new Error("getServerEnv() must never be imported or called on client");
  }

  const parsed = serverEnvSchema.safeParse(process.env);
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((i) => `${i.path.join(".")}: ${i.message}`)
      .join("; ");
    throw new Error(`Invalid CRM environment configuration: ${details}`);
  }

  const data = parsed.data;
  const trustedOrigins = Array.from(
    new Set(
      [
        publicEnv.appUrl,
        publicEnv.storefrontUrl,
        publicEnv.backendApiUrl,
        data.BETTER_AUTH_URL,
        ...data.TRUSTED_ORIGINS.split(",")
          .map((s) => s.trim())
          .filter(Boolean),
      ].map((u) => u.replace(/\/+$/, ""))
    )
  );

  return {
    ...data,
    TRUSTED_ORIGINS_LIST: trustedOrigins,
    IS_PRODUCTION: data.NODE_ENV === "production",
    IS_TEST: data.NODE_ENV === "test",
    IS_DEVELOPMENT: data.NODE_ENV === "development",
    S3_ENABLED: Boolean(
      data.AWS_REGION &&
        data.AWS_ACCESS_KEY_ID &&
        data.AWS_SECRET_ACCESS_KEY &&
        data.AWS_S3_BUCKET
    ),
    RAZORPAY_ENABLED: Boolean(data.RAZORPAY_KEY_ID && data.RAZORPAY_KEY_SECRET),
    RESEND_ENABLED: Boolean(data.RESEND_API_KEY),
  } as const;
}

export function getServerEnv() {
  if (!cachedServerEnv) {
    cachedServerEnv = parseServerEnv();
  }
  return cachedServerEnv;
}
