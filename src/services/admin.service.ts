import {
  AuditActorRole,
  ProductStatus,
  SellerAccountStatus,
  SellerApplicationStatus,
  SellerNotificationType,
  UserRole,
} from "@/generated/prisma/client";
import { dispatchCrmEmail, dispatchSellerNotification } from "@/jobs/queues";
import { recordAuditLog } from "@/lib/audit";
import {
  invalidateCrmDashboardCaches,
  invalidateStorefrontProductCaches,
} from "@/lib/cache-invalidation";
import { ConflictError, NotFoundError, BadRequestError } from "@/lib/errors";
import { decimalToNumber, serializeProductDecimals } from "@/lib/money";
import { prisma } from "@/lib/prisma";
import type { AdminModerateProductInput } from "@/schemas/product.schema";
import type {
  AdminPlatformSettingsInput,
  AdminUpdateSellerInput,
} from "@/schemas/seller.schema";

export class AdminService {
  async getDashboardSummary() {
    const [
      totalSellers,
      pendingApplications,
      approvedSellers,
      rejectedApplications,
      suspendedSellers,
      bannedSellers,
      totalSellerProducts,
      pendingProductApprovals,
      totalReturns,
      totalRefunds,
      sellerOrderAgg,
      recentApplications,
      recentSellers,
    ] = await Promise.all([
      prisma.seller.count(),
      prisma.sellerApplication.count({
        where: {
          status: {
            in: [
              SellerApplicationStatus.PENDING,
              SellerApplicationStatus.UNDER_REVIEW,
            ],
          },
        },
      }),
      prisma.seller.count({
        where: { status: SellerAccountStatus.ACTIVE },
      }),
      prisma.sellerApplication.count({
        where: { status: SellerApplicationStatus.REJECTED },
      }),
      prisma.seller.count({
        where: { status: SellerAccountStatus.SUSPENDED },
      }),
      prisma.seller.count({
        where: { status: SellerAccountStatus.BANNED },
      }),
      prisma.product.count({
        where: { sellerId: { not: null } },
      }),
      prisma.product.count({
        where: { status: ProductStatus.PENDING_REVIEW },
      }),
      prisma.returnRequest.count(),
      prisma.refundRequest.count(),
      prisma.sellerOrder.aggregate({
        where: {
          order: { paymentStatus: { in: ["SUCCESS", "PARTIALLY_REFUNDED"] } },
        },
        _sum: {
          subtotalAmount: true,
          commissionAmount: true,
        },
      }),
      prisma.sellerApplication.findMany({
        take: 6,
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          applicationNumber: true,
          fullName: true,
          businessName: true,
          storeName: true,
          email: true,
          status: true,
          createdAt: true,
        },
      }),
      prisma.seller.findMany({
        take: 6,
        orderBy: { createdAt: "desc" },
        include: {
          user: { select: { name: true, email: true } },
          store: { select: { storeName: true } },
          _count: { select: { products: true, sellerOrders: true } },
        },
      }),
    ]);

    return {
      metrics: {
        totalSellers,
        pendingApplications,
        approvedSellers,
        rejectedApplications,
        suspendedSellers,
        bannedSellers,
        totalSellerProducts,
        pendingProductApprovals,
        totalSellerSales: decimalToNumber(sellerOrderAgg._sum.subtotalAmount),
        totalReturns,
        totalRefunds,
        platformRevenue: decimalToNumber(sellerOrderAgg._sum.commissionAmount),
      },
      recentApplications,
      recentSellers: recentSellers.map((s) => ({
        id: s.id,
        sellerCode: s.sellerCode,
        name: s.user.name,
        email: s.user.email,
        storeName: s.store?.storeName ?? "—",
        status: s.status,
        verificationStatus: s.verificationStatus,
        totalProducts: s._count.products,
        totalOrders: s._count.sellerOrders,
        createdAt: s.createdAt,
      })),
    };
  }

  async listSellers(query: {
    status?: SellerAccountStatus;
    search?: string;
    page: number;
    limit: number;
  }) {
    const skip = (query.page - 1) * query.limit;
    const where = {
      ...(query.status ? { status: query.status } : {}),
      ...(query.search
        ? {
            OR: [
              {
                sellerCode: {
                  contains: query.search,
                  mode: "insensitive" as const,
                },
              },
              {
                user: {
                  OR: [
                    {
                      name: {
                        contains: query.search,
                        mode: "insensitive" as const,
                      },
                    },
                    {
                      email: {
                        contains: query.search,
                        mode: "insensitive" as const,
                      },
                    },
                  ],
                },
              },
              {
                store: {
                  storeName: {
                    contains: query.search,
                    mode: "insensitive" as const,
                  },
                },
              },
            ],
          }
        : {}),
    };

    const [sellers, total] = await Promise.all([
      prisma.seller.findMany({
        where,
        include: {
          user: { select: { id: true, name: true, email: true, phone: true } },
          store: { select: { storeName: true, storeSlug: true } },
          _count: { select: { products: true } },
          sellerOrders: {
            select: { subtotalAmount: true, netAmount: true },
          },
        },
        orderBy: { createdAt: "desc" },
        skip,
        take: query.limit,
      }),
      prisma.seller.count({ where }),
    ]);

    return {
      sellers: sellers.map((s) => ({
        id: s.id,
        sellerCode: s.sellerCode,
        name: s.user.name,
        email: s.user.email,
        storeName: s.store?.storeName ?? "—",
        storeSlug: s.store?.storeSlug ?? "",
        verificationStatus: s.verificationStatus,
        status: s.status,
        totalProducts: s._count.products,
        totalSales: s.sellerOrders.reduce(
          (acc, so) => acc + decimalToNumber(so.subtotalAmount),
          0
        ),
        createdAt: s.createdAt,
      })),
      total,
      page: query.page,
      limit: query.limit,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    };
  }

  async getSellerDetail(sellerId: string) {
    const seller = await prisma.seller.findUnique({
      where: { id: sellerId },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
            role: true,
            isActive: true,
            createdAt: true,
          },
        },
        profile: true,
        store: true,
        documents: { orderBy: { createdAt: "desc" } },
        statusHistory: {
          orderBy: { createdAt: "desc" },
          include: { changedBy: { select: { name: true, email: true } } },
        },
        products: {
          orderBy: { createdAt: "desc" },
          take: 50,
          include: {
            category: { select: { name: true } },
          },
        },
        sellerOrders: {
          orderBy: { createdAt: "desc" },
          take: 30,
          include: {
            order: {
              select: { orderNumber: true, paymentStatus: true, createdAt: true },
            },
          },
        },
        returnRequests: {
          orderBy: { createdAt: "desc" },
          take: 20,
          include: { product: { select: { name: true } } },
        },
        refundRequests: {
          orderBy: { createdAt: "desc" },
          take: 20,
        },
        transactions: {
          orderBy: { createdAt: "desc" },
          take: 30,
        },
        payouts: {
          orderBy: { createdAt: "desc" },
          take: 20,
        },
      },
    });

    if (!seller) {
      throw new NotFoundError("Seller account not found");
    }

    const earningsAgg = await prisma.sellerTransaction.aggregate({
      where: { sellerId, status: { not: "REVERSED" } },
      _sum: {
        grossAmount: true,
        commissionAmount: true,
        refundDeduction: true,
        netAmount: true,
      },
    });

    return {
      ...seller,
      commissionRateOverride: seller.commissionRateOverride
        ? decimalToNumber(seller.commissionRateOverride)
        : null,
      profile: seller.profile
        ? {
            ...seller.profile,
            encryptedAccountNumber: undefined,
            encryptedRoutingCode: undefined,
            encryptedUpiId: undefined,
          }
        : null,
      products: seller.products.map(serializeProductDecimals),
      sellerOrders: seller.sellerOrders.map((so) => ({
        ...so,
        subtotalAmount: decimalToNumber(so.subtotalAmount),
        commissionAmount: decimalToNumber(so.commissionAmount),
        netAmount: decimalToNumber(so.netAmount),
      })),
      refundRequests: seller.refundRequests.map((r) => ({
        ...r,
        amount: decimalToNumber(r.amount),
      })),
      transactions: seller.transactions.map((t) => ({
        ...t,
        grossAmount: decimalToNumber(t.grossAmount),
        commissionAmount: decimalToNumber(t.commissionAmount),
        refundDeduction: decimalToNumber(t.refundDeduction),
        netAmount: decimalToNumber(t.netAmount),
      })),
      payouts: seller.payouts.map((p) => ({
        ...p,
        amount: decimalToNumber(p.amount),
      })),
      financialSummary: {
        grossSales: decimalToNumber(earningsAgg._sum.grossAmount),
        commission: decimalToNumber(earningsAgg._sum.commissionAmount),
        refundDeductions: decimalToNumber(earningsAgg._sum.refundDeduction),
        netEarnings: decimalToNumber(earningsAgg._sum.netAmount),
      },
    };
  }

  async changeSellerStatus(params: {
    sellerId: string;
    adminUserId: string;
    targetStatus: SellerAccountStatus;
    reason: string;
  }) {
    const updated = await prisma.$transaction(async (tx) => {
      const seller = await tx.seller.findUnique({
        where: { id: params.sellerId },
        include: {
          user: { select: { id: true, name: true, email: true, role: true } },
          store: { select: { storeName: true } },
        },
      });
      if (!seller) {
        throw new NotFoundError("Seller account not found");
      }

      if (seller.status === params.targetStatus) {
        throw new ConflictError(
          `Seller account is already in ${params.targetStatus} status`
        );
      }

      if (
        seller.status === SellerAccountStatus.BANNED &&
        params.targetStatus !== SellerAccountStatus.BANNED
      ) {
        throw new ConflictError(
          "Banned seller accounts cannot be reactivated automatically"
        );
      }

      const now = new Date();
      const saved = await tx.seller.update({
        where: { id: seller.id },
        data: {
          status: params.targetStatus,
          ...(params.targetStatus === SellerAccountStatus.SUSPENDED
            ? { suspensionReason: params.reason, suspendedAt: now }
            : {}),
          ...(params.targetStatus === SellerAccountStatus.BANNED
            ? { banReason: params.reason, bannedAt: now }
            : {}),
          ...(params.targetStatus === SellerAccountStatus.ACTIVE
            ? {
                suspensionReason: null,
                reactivatedAt: now,
              }
            : {}),
          statusHistory: {
            create: {
              fromStatus: seller.status,
              toStatus: params.targetStatus,
              reason: params.reason,
              changedByUserId: params.adminUserId,
            },
          },
        },
      });

      if (params.targetStatus === SellerAccountStatus.BANNED) {
        // Revoke SELLER role on user while preserving user & audit history
        await tx.user.update({
          where: { id: seller.user.id },
          data: { role: UserRole.CUSTOMER },
        });
      } else if (params.targetStatus === SellerAccountStatus.ACTIVE) {
        await tx.user.update({
          where: { id: seller.user.id },
          data: { role: UserRole.SELLER },
        });
      }

      return { saved, user: seller.user, storeName: seller.store?.storeName };
    });

    await Promise.allSettled([
      invalidateStorefrontProductCaches(),
      invalidateCrmDashboardCaches(params.sellerId),
      recordAuditLog({
        actorUserId: params.adminUserId,
        actorRole: AuditActorRole.ADMIN,
        action: `SELLER_STATUS_${params.targetStatus}`,
        entityType: "Seller",
        entityId: params.sellerId,
        metadata: { reason: params.reason },
      }),
    ]);

    const notifType =
      params.targetStatus === SellerAccountStatus.SUSPENDED
        ? SellerNotificationType.ACCOUNT_SUSPENDED
        : params.targetStatus === SellerAccountStatus.BANNED
          ? SellerNotificationType.ACCOUNT_BANNED
          : SellerNotificationType.ACCOUNT_REACTIVATED;

    const actionVerb =
      params.targetStatus === SellerAccountStatus.SUSPENDED
        ? "suspended"
        : params.targetStatus === SellerAccountStatus.BANNED
          ? "permanently banned"
          : "reactivated";

    await Promise.allSettled([
      dispatchSellerNotification({
        sellerId: params.sellerId,
        type: notifType,
        title: `Seller account ${actionVerb}`,
        message: `Your seller account has been ${actionVerb}. Reason: ${params.reason}`,
      }),
      dispatchCrmEmail({
        type: "seller-lifecycle",
        to: updated.user.email,
        subject: `Seller Account Update: ${actionVerb.toUpperCase()}`,
        title: `Seller Account ${actionVerb}`,
        recipientName: updated.user.name,
        message: `Your seller account for ${updated.storeName ?? "your store"} has been ${actionVerb} by the platform administrator.`,
        reason: params.reason,
        idempotencyKey: `crm:seller-status:${params.sellerId}:${params.targetStatus}:${Date.now()}`,
      }),
    ]);

    return updated.saved;
  }

  async updateSeller(
    sellerId: string,
    adminUserId: string,
    input: AdminUpdateSellerInput
  ) {
    const existing = await prisma.seller.findUnique({
      where: { id: sellerId },
      include: { profile: true, store: true },
    });
    if (!existing) {
      throw new NotFoundError("Seller account not found");
    }

    const updated = await prisma.$transaction(async (tx) => {
      const seller = await tx.seller.update({
        where: { id: sellerId },
        data: {
          ...(input.commissionRateOverride !== undefined
            ? { commissionRateOverride: input.commissionRateOverride }
            : {}),
          ...(input.verificationStatus !== undefined
            ? { verificationStatus: input.verificationStatus }
            : {}),
        },
      });

      if (
        existing.profile &&
        (input.contactName ||
          input.contactEmail ||
          input.contactPhone ||
          input.businessName)
      ) {
        await tx.sellerProfile.update({
          where: { sellerId },
          data: {
            ...(input.contactName ? { contactName: input.contactName } : {}),
            ...(input.contactEmail
              ? { contactEmail: input.contactEmail }
              : {}),
            ...(input.contactPhone
              ? { contactPhone: input.contactPhone }
              : {}),
            ...(input.businessName
              ? { businessName: input.businessName }
              : {}),
          },
        });
      }

      if (existing.store && input.storeName) {
        await tx.sellerStore.update({
          where: { sellerId },
          data: { storeName: input.storeName },
        });
      }

      return seller;
    });

    await recordAuditLog({
      actorUserId: adminUserId,
      actorRole: AuditActorRole.ADMIN,
      action: "SELLER_UPDATED",
      entityType: "Seller",
      entityId: sellerId,
      metadata: { ...input },
    });

    return {
      ...updated,
      commissionRateOverride: updated.commissionRateOverride
        ? decimalToNumber(updated.commissionRateOverride)
        : null,
    };
  }

  async listAllProducts(query: {
    status?: ProductStatus;
    sellerId?: string;
    search?: string;
    page: number;
    limit: number;
  }) {
    const skip = (query.page - 1) * query.limit;
    const where = {
      ...(query.status ? { status: query.status } : {}),
      ...(query.sellerId ? { sellerId: query.sellerId } : {}),
      ...(query.search
        ? {
            OR: [
              {
                name: {
                  contains: query.search,
                  mode: "insensitive" as const,
                },
              },
              {
                sku: {
                  contains: query.search,
                  mode: "insensitive" as const,
                },
              },
            ],
          }
        : {}),
    };

    const [products, total] = await Promise.all([
      prisma.product.findMany({
        where,
        include: {
          category: { select: { id: true, name: true } },
          seller: {
            select: {
              id: true,
              sellerCode: true,
              status: true,
              store: { select: { storeName: true } },
            },
          },
          images: { orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }], take: 1 },
          approvalHistory: {
            orderBy: { createdAt: "desc" },
            take: 10,
            include: { changedBy: { select: { name: true } } },
          },
        },
        orderBy: { createdAt: "desc" },
        skip,
        take: query.limit,
      }),
      prisma.product.count({ where }),
    ]);

    return {
      products: products.map(serializeProductDecimals),
      total,
      page: query.page,
      limit: query.limit,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    };
  }

  async moderateProduct(
    productId: string,
    adminUserId: string,
    input: AdminModerateProductInput
  ) {
    const product = await prisma.product.findUnique({
      where: { id: productId },
      include: {
        seller: {
          include: { user: { select: { name: true, email: true } } },
        },
      },
    });
    if (!product) {
      throw new NotFoundError("Product not found");
    }

    let nextStatus: ProductStatus;
    switch (input.action) {
      case "APPROVE":
        nextStatus = ProductStatus.PUBLISHED;
        break;
      case "REJECT":
        if (!input.reason || input.reason.trim().length < 3) {
          throw new BadRequestError(
            "A rejection reason is required when rejecting a product"
          );
        }
        nextStatus = ProductStatus.REJECTED;
        break;
      case "UNPUBLISH":
        nextStatus = ProductStatus.DRAFT;
        break;
      case "ARCHIVE":
        nextStatus = ProductStatus.ARCHIVED;
        break;
    }

    const updated = await prisma.$transaction(async (tx) => {
      const saved = await tx.product.update({
        where: { id: productId },
        data: {
          status: nextStatus,
          ...(nextStatus === ProductStatus.PUBLISHED
            ? {
                approvedAt: product.approvedAt ?? new Date(),
                publishedAt: product.publishedAt ?? new Date(),
                rejectionReason: null,
              }
            : {}),
          ...(nextStatus === ProductStatus.REJECTED
            ? { rejectionReason: input.reason ?? null }
            : {}),
        },
      });

      await tx.productApprovalHistory.create({
        data: {
          productId,
          sellerId: product.sellerId,
          fromStatus: product.status,
          toStatus: nextStatus,
          note: input.note ?? null,
          reason: input.reason ?? null,
          changedByUserId: adminUserId,
        },
      });

      return saved;
    });

    await Promise.allSettled([
      invalidateStorefrontProductCaches(product.id, product.slug),
      invalidateCrmDashboardCaches(product.sellerId ?? undefined),
      recordAuditLog({
        actorUserId: adminUserId,
        actorRole: AuditActorRole.ADMIN,
        action: `PRODUCT_${input.action}`,
        entityType: "Product",
        entityId: productId,
        metadata: { from: product.status, to: nextStatus, reason: input.reason },
      }),
    ]);

    if (
      product.seller &&
      (nextStatus === ProductStatus.PUBLISHED ||
        nextStatus === ProductStatus.REJECTED)
    ) {
      const isApproved = nextStatus === ProductStatus.PUBLISHED;
      await dispatchSellerNotification({
        sellerId: product.seller.id,
        type: isApproved
          ? SellerNotificationType.PRODUCT_APPROVED
          : SellerNotificationType.PRODUCT_REJECTED,
        title: isApproved
          ? `Product approved & live: ${product.name}`
          : `Product rejected: ${product.name}`,
        message: isApproved
          ? "Your product passed review and is now live on the storefront."
          : `Reason: ${input.reason}`,
        linkUrl: `/seller/products/${product.id}`,
        alsoSendEmail: {
          to: product.seller.user.email,
          recipientName: product.seller.user.name,
          subject: isApproved
            ? `Product Approved & Published: ${product.name}`
            : `Product Rejected: ${product.name}`,
        },
      });
    }

    return serializeProductDecimals(updated);
  }

  async getPlatformSettings() {
    const existing = await prisma.platformSettings.findUnique({
      where: { id: "default" },
    });
    if (existing) {
      return {
        ...existing,
        defaultCommissionPct: decimalToNumber(existing.defaultCommissionPct),
      };
    }

    const created = await prisma.platformSettings.create({
      data: { id: "default" },
    });
    return {
      ...created,
      defaultCommissionPct: decimalToNumber(created.defaultCommissionPct),
    };
  }

  async updatePlatformSettings(
    adminUserId: string,
    input: AdminPlatformSettingsInput
  ) {
    const saved = await prisma.platformSettings.upsert({
      where: { id: "default" },
      update: {
        ...input,
        updatedByUserId: adminUserId,
      },
      create: {
        id: "default",
        ...input,
        updatedByUserId: adminUserId,
      },
    });

    await recordAuditLog({
      actorUserId: adminUserId,
      actorRole: AuditActorRole.ADMIN,
      action: "PLATFORM_SETTINGS_UPDATED",
      entityType: "PlatformSettings",
      entityId: "default",
      metadata: { ...input },
    });

    return {
      ...saved,
      defaultCommissionPct: decimalToNumber(saved.defaultCommissionPct),
    };
  }
}

export const adminService = new AdminService();
