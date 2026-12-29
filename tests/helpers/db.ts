import crypto from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import { NextRequest } from "next/server";
import type { UserRole } from "@/generated/prisma/client";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function resetDatabase(): Promise<void> {
  await prisma.$executeRawUnsafe(`
    TRUNCATE TABLE
      "audit_logs",
      "seller_notifications",
      "seller_transactions",
      "seller_payouts",
      "refund_request_history",
      "refund_requests",
      "return_comments",
      "return_requests",
      "seller_order_status_history",
      "seller_orders",
      "product_approval_history",
      "seller_status_history",
      "seller_verification_documents",
      "seller_stores",
      "seller_profiles",
      "sellers",
      "seller_applications",
      "idempotency_records",
      "email_logs",
      "notifications",
      "inventory_movements",
      "inventory_reservations",
      "webhook_events",
      "refunds",
      "payment_transactions",
      "payments",
      "order_status_history",
      "order_addresses",
      "order_items",
      "orders",
      "coupon_usages",
      "coupons",
      "shipping_methods",
      "wishlist_items",
      "wishlists",
      "cart_items",
      "carts",
      "product_reviews",
      "product_attributes",
      "product_variants",
      "product_images",
      "products",
      "brands",
      "categories",
      "user_addresses",
      "verification",
      "account",
      "session",
      "user"
    CASCADE;
  `);

  await prisma.platformSettings.upsert({
    where: { id: "default" },
    update: {
      defaultCommissionPct: 10,
      requireProductModeration: true,
      requireTaxIdForApplication: false,
      requireVerificationDocs: false,
      allowSellerDirectReturnDecision: true,
      allowSellerDirectCancelRequest: true,
    },
    create: {
      id: "default",
      defaultCommissionPct: 10,
      requireProductModeration: true,
      requireTaxIdForApplication: false,
      requireVerificationDocs: false,
      allowSellerDirectReturnDecision: true,
      allowSellerDirectCancelRequest: true,
    },
  });
}

export async function createTestUser(params: {
  email: string;
  password: string;
  name?: string;
  role?: UserRole;
  isActive?: boolean;
}) {
  const userId = crypto.randomUUID();
  const passwordHash = await hashPassword(params.password);

  return prisma.user.create({
    data: {
      id: userId,
      email: params.email.toLowerCase(),
      name: params.name ?? "Test User",
      emailVerified: true,
      role: params.role ?? "CUSTOMER",
      isActive: params.isActive ?? true,
      accounts: {
        create: {
          id: crypto.randomUUID(),
          accountId: userId,
          providerId: "credential",
          password: passwordHash,
        },
      },
    },
  });
}

export async function signInAsTestUser(params: {
  email: string;
  password: string;
  name?: string;
  role?: UserRole;
}) {
  const user = await createTestUser(params);
  const res = await auth.handler(
    new Request("http://localhost:3001/api/auth/sign-in/email", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: params.email,
        password: params.password,
      }),
    })
  );

  if (!res.ok) {
    throw new Error(`Better Auth test sign-in failed: ${res.status}`);
  }

  const rawCookies = res.headers.getSetCookie();
  const cookieHeader = rawCookies
    .map((c) => c.split(";")[0])
    .filter(Boolean)
    .join("; ");

  return {
    user,
    cookieHeader,
    makeRequest(
      path: string,
      init?: { method?: string; headers?: HeadersInit; body?: BodyInit | null }
    ) {
      const headers = new Headers(init?.headers);
      headers.set("Cookie", cookieHeader);
      headers.set("Origin", "http://localhost:3001");
      return new NextRequest(`http://localhost:3001${path}`, {
        method: init?.method,
        body: init?.body ?? undefined,
        headers,
      });
    },
  };
}
