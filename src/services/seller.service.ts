import { ProductStatus, SellerOrderFulfillmentStatus } from "@/generated/prisma/client";
import { decryptSensitiveField, encryptSensitiveField, maskSecret } from "@/lib/crypto";
import { ConflictError, NotFoundError } from "@/lib/errors";
import { decimalToNumber } from "@/lib/money";
import { prisma } from "@/lib/prisma";
import type {
  UpdatePayoutBankSettingsInput,
  UpdateSellerProfileInput,
  UpdateSellerStoreInput,
} from "@/schemas/seller.schema";

export type DashboardRange = "today" | "7d" | "30d" | "90d" | "custom";

function resolveDateRange(
  range: DashboardRange,
  customFrom?: string,
  customTo?: string
): { from: Date; to: Date } {
  const now = new Date();
  const to = customTo ? new Date(customTo) : now;
  if (Number.isNaN(to.getTime())) {
    return { from: new Date(now.getTime() - 30 * 86400_000), to: now };
  }

  if (range === "custom" && customFrom) {
    const parsedFrom = new Date(customFrom);
    if (!Number.isNaN(parsedFrom.getTime())) {
      return { from: parsedFrom, to };
    }
  }

  const start = new Date(to);
  switch (range) {
    case "today":
      start.setHours(0, 0, 0, 0);
      return { from: start, to };
    case "7d":
      return { from: new Date(to.getTime() - 7 * 86400_000), to };
    case "90d":
      return { from: new Date(to.getTime() - 90 * 86400_000), to };
    case "30d":
    default:
      return { from: new Date(to.getTime() - 30 * 86400_000), to };
  }
}

export class SellerService {
  async getDashboardData(params: {
    sellerId: string;
    range?: DashboardRange;
    from?: string;
    to?: string;
  }) {
    const { from, to } = resolveDateRange(
      params.range ?? "30d",
      params.from,
      params.to
    );

    const [
      sellerOrdersInRange,
      totalProducts,
      activeProducts,
      pendingOrders,
      deliveredOrders,
      returnRequestsCount,
      refundRequestsCount,
      allTransactions,
      paidPayoutsAgg,
      allSellerProducts,
      recentOrders,
      recentNotifications,
      bestSellingItems,
    ] = await Promise.all([
      prisma.sellerOrder.findMany({
        where: {
          sellerId: params.sellerId,
          createdAt: { gte: from, lte: to },
        },
        include: {
          order: {
            select: {
              orderNumber: true,
              paymentStatus: true,
              createdAt: true,
              user: { select: { name: true } },
            },
          },
        },
        orderBy: { createdAt: "asc" },
      }),
      prisma.product.count({ where: { sellerId: params.sellerId } }),
      prisma.product.count({
        where: {
          sellerId: params.sellerId,
          status: { in: [ProductStatus.PUBLISHED, ProductStatus.ACTIVE] },
        },
      }),
      prisma.sellerOrder.count({
        where: {
          sellerId: params.sellerId,
          status: {
            in: [
              SellerOrderFulfillmentStatus.PENDING,
              SellerOrderFulfillmentStatus.ACCEPTED,
              SellerOrderFulfillmentStatus.PROCESSING,
              SellerOrderFulfillmentStatus.READY_TO_SHIP,
            ],
          },
        },
      }),
      prisma.sellerOrder.count({
        where: {
          sellerId: params.sellerId,
          status: SellerOrderFulfillmentStatus.DELIVERED,
          createdAt: { gte: from, lte: to },
        },
      }),
      prisma.returnRequest.count({
        where: {
          sellerId: params.sellerId,
          createdAt: { gte: from, lte: to },
        },
      }),
      prisma.refundRequest.count({
        where: {
          sellerId: params.sellerId,
          createdAt: { gte: from, lte: to },
        },
      }),
      prisma.sellerTransaction.findMany({
        where: { sellerId: params.sellerId },
        select: {
          type: true,
          status: true,
          grossAmount: true,
          commissionAmount: true,
          refundDeduction: true,
          netAmount: true,
          createdAt: true,
        },
      }),
      prisma.sellerPayout.aggregate({
        where: { sellerId: params.sellerId, status: "PAID" },
        _sum: { amount: true },
      }),
      prisma.product.findMany({
        where: {
          sellerId: params.sellerId,
          status: { not: ProductStatus.ARCHIVED },
        },
        select: {
          id: true,
          name: true,
          sku: true,
          stockQuantity: true,
          reservedQuantity: true,
          lowStockThreshold: true,
          variants: {
            where: { isActive: true },
            select: {
              id: true,
              name: true,
              sku: true,
              stockQuantity: true,
              reservedQuantity: true,
              lowStockThreshold: true,
            },
          },
        },
      }),
      prisma.sellerOrder.findMany({
        where: { sellerId: params.sellerId },
        take: 6,
        orderBy: { createdAt: "desc" },
        include: {
          order: {
            select: {
              orderNumber: true,
              paymentStatus: true,
              user: { select: { name: true } },
            },
          },
          items: { select: { productName: true, quantity: true } },
        },
      }),
      prisma.sellerNotification.findMany({
        where: { sellerId: params.sellerId },
        take: 6,
        orderBy: { createdAt: "desc" },
      }),
      prisma.orderItem.groupBy({
        by: ["productId", "productName"],
        where: {
          sellerId: params.sellerId,
          createdAt: { gte: from, lte: to },
          order: { paymentStatus: { in: ["SUCCESS", "PARTIALLY_REFUNDED"] } },
        },
        _sum: { quantity: true, totalPrice: true, sellerNetAmount: true },
        orderBy: { _sum: { totalPrice: "desc" } },
        take: 6,
      }),
    ]);

    const lowStockProducts: Array<{
      id: string;
      name: string;
      sku: string;
      availableStock: number;
      threshold: number;
    }> = [];

    for (const p of allSellerProducts) {
      if (p.variants.length > 0) {
        for (const v of p.variants) {
          const avail = Math.max(0, v.stockQuantity - v.reservedQuantity);
          if (avail <= v.lowStockThreshold) {
            lowStockProducts.push({
              id: p.id,
              name: `${p.name} (${v.name})`,
              sku: v.sku,
              availableStock: avail,
              threshold: v.lowStockThreshold,
            });
          }
        }
      } else {
        const avail = Math.max(0, p.stockQuantity - p.reservedQuantity);
        if (avail <= p.lowStockThreshold) {
          lowStockProducts.push({
            id: p.id,
            name: p.name,
            sku: p.sku,
            availableStock: avail,
            threshold: p.lowStockThreshold,
          });
        }
      }
    }

    const totalSales = sellerOrdersInRange
      .filter((so) => so.status !== SellerOrderFulfillmentStatus.CANCELLED)
      .reduce((sum, so) => sum + decimalToNumber(so.subtotalAmount), 0);

    const totalEarningsInRange = allTransactions
      .filter(
        (t) =>
          t.status !== "REVERSED" &&
          t.createdAt >= from &&
          t.createdAt <= to
      )
      .reduce((sum, t) => sum + decimalToNumber(t.netAmount), 0);

    const pendingEarnings = allTransactions
      .filter((t) => t.status === "PENDING")
      .reduce((sum, t) => sum + decimalToNumber(t.netAmount), 0);

    const availableEarningsRaw = allTransactions
      .filter((t) => t.status === "AVAILABLE")
      .reduce((sum, t) => sum + decimalToNumber(t.netAmount), 0);

    const paidBalance = decimalToNumber(paidPayoutsAgg._sum.amount);
    const availableBalance = Math.max(0, availableEarningsRaw);

    // Aggregate time-series by YYYY-MM-DD
    const dayMap = new Map<
      string,
      { date: string; sales: number; orders: number; netRevenue: number }
    >();
    for (const so of sellerOrdersInRange) {
      if (so.status === SellerOrderFulfillmentStatus.CANCELLED) continue;
      const dayKey = so.createdAt.toISOString().slice(0, 10);
      const entry = dayMap.get(dayKey) ?? {
        date: dayKey,
        sales: 0,
        orders: 0,
        netRevenue: 0,
      };
      entry.sales += decimalToNumber(so.subtotalAmount);
      entry.netRevenue += decimalToNumber(so.netAmount);
      entry.orders += 1;
      dayMap.set(dayKey, entry);
    }

    return {
      range: { from: from.toISOString(), to: to.toISOString() },
      kpis: {
        totalSales,
        totalOrders: sellerOrdersInRange.length,
        totalProducts,
        activeProducts,
        pendingOrders,
        deliveredOrders,
        returnRequests: returnRequestsCount,
        refundRequests: refundRequestsCount,
        totalEarnings: totalEarningsInRange,
        pendingEarnings,
        availableBalance,
        paidBalance,
        lowStockCount: lowStockProducts.length,
      },
      charts: {
        timeSeries: Array.from(dayMap.values()),
        bestSellingProducts: bestSellingItems.map((item) => ({
          productId: item.productId,
          productName: item.productName,
          unitsSold: item._sum.quantity ?? 0,
          grossRevenue: decimalToNumber(item._sum.totalPrice),
          netRevenue: decimalToNumber(item._sum.sellerNetAmount),
        })),
      },
      recentOrders: recentOrders.map((so) => ({
        id: so.id,
        sellerOrderNumber: so.sellerOrderNumber,
        orderNumber: so.order.orderNumber,
        customerName: so.order.user.name,
        status: so.status,
        paymentStatus: so.order.paymentStatus,
        subtotalAmount: decimalToNumber(so.subtotalAmount),
        netAmount: decimalToNumber(so.netAmount),
        itemCount: so.items.reduce((acc, i) => acc + i.quantity, 0),
        createdAt: so.createdAt,
      })),
      recentSales: sellerOrdersInRange
        .slice(-6)
        .reverse()
        .map((so) => ({
          id: so.id,
          sellerOrderNumber: so.sellerOrderNumber,
          orderNumber: so.order.orderNumber,
          grossAmount: decimalToNumber(so.subtotalAmount),
          commissionAmount: decimalToNumber(so.commissionAmount),
          netAmount: decimalToNumber(so.netAmount),
          paymentStatus: so.order.paymentStatus,
          createdAt: so.createdAt,
        })),
      lowStockAlerts: lowStockProducts.slice(0, 8),
      recentNotifications,
    };
  }

  async getSellerProfileAndStore(sellerId: string) {
    const seller = await prisma.seller.findUnique({
      where: { id: sellerId },
      include: {
        user: { select: { id: true, name: true, email: true, image: true } },
        profile: true,
        store: true,
        documents: { orderBy: { createdAt: "desc" } },
      },
    });
    if (!seller) {
      throw new NotFoundError("Seller account not found");
    }

    const decryptedRouting = decryptSensitiveField(
      seller.profile?.encryptedRoutingCode
    );
    const decryptedUpi = decryptSensitiveField(seller.profile?.encryptedUpiId);

    return {
      id: seller.id,
      sellerCode: seller.sellerCode,
      status: seller.status,
      verificationStatus: seller.verificationStatus,
      commissionRateOverride: seller.commissionRateOverride
        ? decimalToNumber(seller.commissionRateOverride)
        : null,
      user: seller.user,
      profile: seller.profile
        ? {
            contactName: seller.profile.contactName,
            contactEmail: seller.profile.contactEmail,
            contactPhone: seller.profile.contactPhone,
            businessName: seller.profile.businessName,
            businessType: seller.profile.businessType,
            businessRegistrationNumber:
              seller.profile.businessRegistrationNumber,
            taxId: seller.profile.taxId,
            addressLine1: seller.profile.addressLine1,
            addressLine2: seller.profile.addressLine2,
            city: seller.profile.city,
            state: seller.profile.state,
            postalCode: seller.profile.postalCode,
            country: seller.profile.country,
            bankAccountHolder: seller.profile.bankAccountHolder,
            bankName: seller.profile.bankName,
            maskedAccountNumber: seller.profile.accountNumberLast4
              ? `••••••${seller.profile.accountNumberLast4}`
              : null,
            maskedRoutingCode: decryptedRouting
              ? maskSecret(decryptedRouting, 4)
              : null,
            maskedUpiId: decryptedUpi ? maskSecret(decryptedUpi, 4) : null,
            payoutSchedule: seller.profile.payoutSchedule,
          }
        : null,
      store: seller.store,
      documents: seller.documents,
    };
  }

  async updateSellerProfile(sellerId: string, input: UpdateSellerProfileInput) {
    const existing = await prisma.sellerProfile.findUnique({
      where: { sellerId },
    });
    if (!existing) {
      throw new NotFoundError("Seller profile not found");
    }

    return prisma.sellerProfile.update({
      where: { sellerId },
      data: {
        contactName: input.contactName,
        contactEmail: input.contactEmail,
        contactPhone: input.contactPhone,
        businessName: input.businessName,
        businessType: input.businessType,
        businessRegistrationNumber: input.businessRegistrationNumber ?? null,
        taxId: input.taxId ?? null,
        addressLine1: input.addressLine1,
        addressLine2: input.addressLine2 ?? null,
        city: input.city,
        state: input.state,
        postalCode: input.postalCode,
        country: input.country,
      },
    });
  }

  async updateSellerStore(sellerId: string, input: UpdateSellerStoreInput) {
    const existing = await prisma.sellerStore.findUnique({
      where: { sellerId },
    });
    if (!existing) {
      throw new NotFoundError("Seller store not found");
    }

    const slugConflict = await prisma.sellerStore.findFirst({
      where: { storeSlug: input.storeSlug, sellerId: { not: sellerId } },
      select: { id: true },
    });
    if (slugConflict) {
      throw new ConflictError("Store slug is already used by another store");
    }

    return prisma.sellerStore.update({
      where: { sellerId },
      data: {
        storeName: input.storeName,
        storeSlug: input.storeSlug,
        description: input.description ?? null,
        logoUrl: input.logoUrl ?? null,
        logoPublicId: input.logoPublicId ?? null,
        bannerUrl: input.bannerUrl ?? null,
        bannerPublicId: input.bannerPublicId ?? null,
        supportEmail: input.supportEmail ?? null,
        supportPhone: input.supportPhone ?? null,
        returnPolicy: input.returnPolicy ?? null,
        shippingPolicy: input.shippingPolicy ?? null,
        socialLinks: input.socialLinks ?? undefined,
      },
    });
  }

  async updatePayoutBankSettings(
    sellerId: string,
    input: UpdatePayoutBankSettingsInput
  ) {
    const profile = await prisma.sellerProfile.findUnique({
      where: { sellerId },
    });
    if (!profile) {
      throw new NotFoundError("Seller profile not found");
    }

    return prisma.sellerProfile.update({
      where: { sellerId },
      data: {
        bankAccountHolder: input.bankAccountHolder,
        bankName: input.bankName,
        payoutSchedule: input.payoutSchedule,
        ...(input.accountNumber
          ? {
              encryptedAccountNumber: encryptSensitiveField(
                input.accountNumber
              ),
              accountNumberLast4: input.accountNumber.slice(-4),
            }
          : {}),
        ...(input.routingCode
          ? {
              encryptedRoutingCode: encryptSensitiveField(
                input.routingCode.toUpperCase()
              ),
            }
          : {}),
        ...(input.upiId !== undefined
          ? {
              encryptedUpiId: input.upiId
                ? encryptSensitiveField(input.upiId)
                : null,
            }
          : {}),
      },
      select: {
        bankAccountHolder: true,
        bankName: true,
        accountNumberLast4: true,
        payoutSchedule: true,
      },
    });
  }

  async listNotifications(
    sellerId: string,
    query: { unreadOnly?: boolean; page: number; limit: number }
  ) {
    const skip = (query.page - 1) * query.limit;
    const where = {
      sellerId,
      ...(query.unreadOnly ? { isRead: false } : {}),
    };

    const [notifications, total, unreadCount] = await Promise.all([
      prisma.sellerNotification.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip,
        take: query.limit,
      }),
      prisma.sellerNotification.count({ where }),
      prisma.sellerNotification.count({ where: { sellerId, isRead: false } }),
    ]);

    return { notifications, total, unreadCount };
  }

  async markNotificationRead(sellerId: string, notificationId: string) {
    const notif = await prisma.sellerNotification.findFirst({
      where: { id: notificationId, sellerId },
    });
    if (!notif) {
      throw new NotFoundError("Notification not found");
    }

    return prisma.sellerNotification.update({
      where: { id: notificationId },
      data: { isRead: true, readAt: new Date() },
    });
  }

  async markAllNotificationsRead(sellerId: string) {
    const res = await prisma.sellerNotification.updateMany({
      where: { sellerId, isRead: false },
      data: { isRead: true, readAt: new Date() },
    });
    return { updatedCount: res.count };
  }
}

export const sellerService = new SellerService();
