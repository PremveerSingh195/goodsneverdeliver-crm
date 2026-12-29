import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { ROLES, SELLER_ACCOUNT_STATUS, type UserRole } from "@/constants";
import { ROUTES } from "@/constants/routes";
import type { Seller, SellerProfile, SellerStore } from "@/generated/prisma/client";
import { auth } from "./auth";
import { assertTrustedOrigin } from "./csrf";
import { ForbiddenError, UnauthorizedError } from "./errors";
import { prisma } from "./prisma";

export interface AuthenticatedUserContext {
  id: string;
  name: string;
  email: string;
  emailVerified: boolean;
  image: string | null;
  phone: string | null;
  role: UserRole;
  isActive: boolean;
  sessionId: string;
}

export interface AuthenticatedSellerContext {
  user: AuthenticatedUserContext;
  seller: Seller & {
    profile: SellerProfile | null;
    store: SellerStore | null;
  };
}

function normalizeRole(role: unknown): UserRole {
  if (role === ROLES.ADMIN) return ROLES.ADMIN;
  if (role === ROLES.SELLER) return ROLES.SELLER;
  return ROLES.CUSTOMER;
}

/**
 * Authoritative server-side session resolution backed by live PostgreSQL User row.
 * Never trusts stale cookie claims for role, active status, or seller state.
 */
export async function getServerAuthContext(
  requestHeaders?: Headers
): Promise<AuthenticatedUserContext | null> {
  const hdrs = requestHeaders ?? (await headers());
  const sessionResult = await auth.api.getSession({ headers: hdrs });
  if (!sessionResult?.user || !sessionResult.session) {
    return null;
  }

  const dbUser = await prisma.user.findUnique({
    where: { id: sessionResult.user.id },
    select: {
      id: true,
      name: true,
      email: true,
      emailVerified: true,
      image: true,
      phone: true,
      role: true,
      isActive: true,
    },
  });

  if (!dbUser || !dbUser.isActive) {
    return null;
  }

  return {
    id: dbUser.id,
    name: dbUser.name,
    email: dbUser.email,
    emailVerified: dbUser.emailVerified,
    image: dbUser.image,
    phone: dbUser.phone,
    role: normalizeRole(dbUser.role),
    isActive: dbUser.isActive,
    sessionId: sessionResult.session.id,
  };
}

export async function requireApiUser(
  request?: Request
): Promise<AuthenticatedUserContext> {
  if (request) {
    assertTrustedOrigin(request);
  }
  const ctx = await getServerAuthContext(request?.headers);
  if (!ctx) {
    throw new UnauthorizedError("Authentication required");
  }
  return ctx;
}

export async function requireApiSeller(
  request?: Request
): Promise<AuthenticatedSellerContext> {
  const user = await requireApiUser(request);
  if (user.role !== ROLES.SELLER) {
    throw new ForbiddenError(
      "Approved seller account required for this operation"
    );
  }

  const seller = await prisma.seller.findUnique({
    where: { userId: user.id },
    include: {
      profile: true,
      store: true,
    },
  });

  if (!seller) {
    throw new ForbiddenError("Seller profile not found");
  }

  if (seller.status === SELLER_ACCOUNT_STATUS.BANNED) {
    throw new ForbiddenError(
      `Your seller account has been banned${seller.banReason ? `: ${seller.banReason}` : "."}`
    );
  }
  if (seller.status === SELLER_ACCOUNT_STATUS.SUSPENDED) {
    throw new ForbiddenError(
      `Your seller account is suspended${seller.suspensionReason ? `: ${seller.suspensionReason}` : "."}`
    );
  }
  if (seller.status !== SELLER_ACCOUNT_STATUS.ACTIVE) {
    throw new ForbiddenError("Your seller account is pending approval");
  }

  return { user, seller };
}

export async function requireApiAdmin(
  request?: Request
): Promise<AuthenticatedUserContext> {
  const user = await requireApiUser(request);
  if (user.role !== ROLES.ADMIN) {
    throw new ForbiddenError("Platform administrator access required");
  }
  return user;
}

export async function requirePageUser(
  callbackPath?: string
): Promise<AuthenticatedUserContext> {
  const ctx = await getServerAuthContext();
  if (!ctx) {
    const loginUrl = callbackPath
      ? `${ROUTES.login}?callbackUrl=${encodeURIComponent(callbackPath)}`
      : ROUTES.login;
    redirect(loginUrl);
  }
  return ctx;
}

export async function requirePageSeller(callbackPath?: string): Promise<
  | { allowed: true; context: AuthenticatedSellerContext }
  | {
      allowed: false;
      user: AuthenticatedUserContext;
      reason:
        | "NOT_SELLER"
        | "PENDING"
        | "SUSPENDED"
        | "BANNED";
      details?: string | null;
      applicationNumber?: string | null;
    }
> {
  const user = await requirePageUser(callbackPath ?? ROUTES.sellerDashboard);

  if (user.role === ROLES.ADMIN) {
    return {
      allowed: false,
      user,
      reason: "NOT_SELLER",
      details:
        "You are signed in as a Platform Administrator. Manage sellers from the Admin Dashboard.",
    };
  }

  const seller = await prisma.seller.findUnique({
    where: { userId: user.id },
    include: { profile: true, store: true },
  });

  if (!seller) {
    const latestApp = await prisma.sellerApplication.findFirst({
      where: {
        OR: [{ userId: user.id }, { email: user.email }],
      },
      orderBy: { createdAt: "desc" },
      select: { applicationNumber: true, status: true, rejectionReason: true },
    });
    return {
      allowed: false,
      user,
      reason: "NOT_SELLER",
      applicationNumber: latestApp?.applicationNumber ?? null,
      details: latestApp
        ? `Latest application ${latestApp.applicationNumber} is currently ${latestApp.status}.`
        : "You do not have an approved seller account yet.",
    };
  }

  if (seller.status === SELLER_ACCOUNT_STATUS.BANNED) {
    return {
      allowed: false,
      user,
      reason: "BANNED",
      details: seller.banReason,
    };
  }

  if (seller.status === SELLER_ACCOUNT_STATUS.SUSPENDED) {
    return {
      allowed: false,
      user,
      reason: "SUSPENDED",
      details: seller.suspensionReason,
    };
  }

  if (
    seller.status !== SELLER_ACCOUNT_STATUS.ACTIVE ||
    user.role !== ROLES.SELLER
  ) {
    return {
      allowed: false,
      user,
      reason: "PENDING",
      details: "Your seller account is awaiting administrator activation.",
    };
  }

  return {
    allowed: true,
    context: { user, seller },
  };
}

export async function requirePageAdmin(
  callbackPath?: string
): Promise<AuthenticatedUserContext> {
  const user = await requirePageUser(callbackPath ?? ROUTES.adminDashboard);
  if (user.role !== ROLES.ADMIN) {
    redirect(ROUTES.home);
  }
  return user;
}

export function getSafeCallbackUrl(
  rawUrl: string | null | undefined,
  fallback: string = ROUTES.home
): string {
  if (!rawUrl) return fallback;
  if (rawUrl.startsWith("/") && !rawUrl.startsWith("//")) {
    return rawUrl;
  }
  return fallback;
}
