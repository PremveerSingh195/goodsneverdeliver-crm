import { SELLER_ORDER_TRANSITIONS } from "@/constants";
import {
  AuditActorRole,
  OrderStatus,
  SellerNotificationType,
  SellerOrderFulfillmentStatus,
  SellerTransactionStatus,
  type Prisma,
} from "@/generated/prisma/client";
import { dispatchSellerNotification } from "@/jobs/queues";
import { recordAuditLog } from "@/lib/audit";
import { invalidateCrmDashboardCaches } from "@/lib/cache-invalidation";
import {
  BadRequestError,
  ConflictError,
  NotFoundError,
} from "@/lib/errors";
import { decimalToNumber } from "@/lib/money";
import { prisma } from "@/lib/prisma";
import type {
  SellerOrderQuery,
  SellerSalesQuery,
  UpdateSellerOrderStatusInput,
} from "@/schemas/order.schema";

export class SellerOrderService {
  async listSellerOrders(sellerId: string, query: SellerOrderQuery) {
    const skip = (query.page - 1) * query.limit;
    const where: Prisma.SellerOrderWhereInput = {
      sellerId,
      ...(query.status ? { status: query.status } : {}),
      ...(query.search
        ? {
            OR: [
              {
                sellerOrderNumber: {
                  contains: query.search,
                  mode: "insensitive",
                },
              },
              {
                order: {
                  orderNumber: {
                    contains: query.search,
                    mode: "insensitive",
                  },
                },
              },
              {
                order: {
                  user: {
                    name: { contains: query.search, mode: "insensitive" },
                  },
                },
              },
            ],
          }
        : {}),
    };

    const [rows, total] = await Promise.all([
      prisma.sellerOrder.findMany({
        where,
        include: {
          order: {
            select: {
              id: true,
              orderNumber: true,
              paymentStatus: true,
              shippingMethodName: true,
              createdAt: true,
              user: { select: { name: true, email: true } },
              addresses: {
                where: { type: "SHIPPING" },
                select: {
                  fullName: true,
                  phone: true,
                  city: true,
                  state: true,
                  postalCode: true,
                  country: true,
                },
              },
            },
          },
          items: {
            where: { sellerId },
            select: {
              id: true,
              productId: true,
              productName: true,
              variantName: true,
              sku: true,
              quantity: true,
              unitPrice: true,
              totalPrice: true,
              imageUrl: true,
            },
          },
        },
        orderBy: { createdAt: "desc" },
        skip,
        take: query.limit,
      }),
      prisma.sellerOrder.count({ where }),
    ]);

    return {
      orders: rows.map((so) => ({
        id: so.id,
        sellerOrderNumber: so.sellerOrderNumber,
        orderId: so.orderId,
        orderNumber: so.order.orderNumber,
        status: so.status,
        paymentStatus: so.order.paymentStatus,
        shippingMethodName: so.order.shippingMethodName,
        customerName:
          so.order.addresses[0]?.fullName ?? so.order.user.name,
        shippingCity: so.order.addresses[0]?.city ?? "—",
        shippingState: so.order.addresses[0]?.state ?? "—",
        subtotalAmount: decimalToNumber(so.subtotalAmount),
        commissionAmount: decimalToNumber(so.commissionAmount),
        netAmount: decimalToNumber(so.netAmount),
        currency: so.currency,
        trackingNumber: so.trackingNumber,
        carrier: so.carrier,
        items: so.items.map((item) => ({
          ...item,
          unitPrice: decimalToNumber(item.unitPrice),
          totalPrice: decimalToNumber(item.totalPrice),
        })),
        createdAt: so.createdAt,
      })),
      total,
      page: query.page,
      limit: query.limit,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    };
  }

  /**
   * Strict seller-scoped order detail. Only returns items belonging to this sellerId;
   * never exposes other vendors' items, pricing, or totals on multi-vendor orders.
   */
  async getSellerOrderDetail(sellerId: string, sellerOrderId: string) {
    const so = await prisma.sellerOrder.findFirst({
      where: { id: sellerOrderId, sellerId },
      include: {
        order: {
          select: {
            id: true,
            orderNumber: true,
            status: true,
            paymentStatus: true,
            shippingMethodName: true,
            notes: true,
            createdAt: true,
            user: { select: { name: true, email: true, phone: true } },
            addresses: {
              where: { type: "SHIPPING" },
              select: {
                fullName: true,
                phone: true,
                line1: true,
                line2: true,
                city: true,
                state: true,
                postalCode: true,
                country: true,
              },
            },
          },
        },
        items: {
          where: { sellerId },
        },
        statusHistory: {
          orderBy: { createdAt: "asc" },
          include: { changedBy: { select: { name: true } } },
        },
        returns: {
          where: { sellerId },
          orderBy: { createdAt: "desc" },
        },
      },
    });

    if (!so) {
      throw new NotFoundError("Seller order not found");
    }

    return {
      id: so.id,
      sellerOrderNumber: so.sellerOrderNumber,
      orderId: so.orderId,
      orderNumber: so.order.orderNumber,
      parentOrderStatus: so.order.status,
      paymentStatus: so.order.paymentStatus,
      shippingMethodName: so.order.shippingMethodName,
      customerNotes: so.order.notes,
      status: so.status,
      subtotalAmount: decimalToNumber(so.subtotalAmount),
      commissionAmount: decimalToNumber(so.commissionAmount),
      netAmount: decimalToNumber(so.netAmount),
      currency: so.currency,
      trackingNumber: so.trackingNumber,
      carrier: so.carrier,
      shippingNotes: so.shippingNotes,
      cancellationReason: so.cancellationReason,
      acceptedAt: so.acceptedAt,
      readyToShipAt: so.readyToShipAt,
      shippedAt: so.shippedAt,
      deliveredAt: so.deliveredAt,
      cancelledAt: so.cancelledAt,
      createdAt: so.createdAt,
      customer: {
        name: so.order.addresses[0]?.fullName ?? so.order.user.name,
        email: so.order.user.email,
        phone: so.order.addresses[0]?.phone ?? so.order.user.phone,
      },
      shippingAddress: so.order.addresses[0] ?? null,
      items: so.items.map((item) => ({
        id: item.id,
        productId: item.productId,
        variantId: item.variantId,
        productName: item.productName,
        variantName: item.variantName,
        sku: item.sku,
        quantity: item.quantity,
        unitPrice: decimalToNumber(item.unitPrice),
        totalPrice: decimalToNumber(item.totalPrice),
        commissionRate: item.commissionRate
          ? decimalToNumber(item.commissionRate)
          : null,
        commissionAmount: item.commissionAmount
          ? decimalToNumber(item.commissionAmount)
          : null,
        sellerNetAmount: item.sellerNetAmount
          ? decimalToNumber(item.sellerNetAmount)
          : null,
        imageUrl: item.imageUrl,
      })),
      statusHistory: so.statusHistory,
      returns: so.returns,
    };
  }

  async updateSellerOrderStatus(
    sellerId: string,
    actorUserId: string,
    sellerOrderId: string,
    input: UpdateSellerOrderStatusInput
  ) {
    if (input.status === "CANCELLATION_REQUESTED") {
      const settings = await prisma.platformSettings.findUnique({
        where: { id: "default" },
        select: { allowSellerDirectCancelRequest: true },
      });
      if (settings && !settings.allowSellerDirectCancelRequest) {
        throw new ConflictError(
          "Seller cancellation requests are disabled by platform settings"
        );
      }
    }

    const updated = await prisma.$transaction(async (tx) => {
      const rows = await tx.$queryRaw<
        Array<{
          id: string;
          sellerId: string;
          orderId: string;
          status: SellerOrderFulfillmentStatus;
          trackingNumber: string | null;
          carrier: string | null;
        }>
      >`
        SELECT id, "sellerId", "orderId", status, "trackingNumber", carrier
        FROM "seller_orders"
        WHERE id = ${sellerOrderId}
        FOR UPDATE
      `;
      const row = rows[0];
      if (!row || row.sellerId !== sellerId) {
        throw new NotFoundError("Seller order not found");
      }

      const parentOrder = await tx.order.findUniqueOrThrow({
        where: { id: row.orderId },
        select: { id: true, orderNumber: true, paymentStatus: true, status: true },
      });

      if (
        parentOrder.paymentStatus !== "SUCCESS" &&
        ["ACCEPTED", "PROCESSING", "READY_TO_SHIP", "SHIPPED", "DELIVERED"].includes(
          input.status
        )
      ) {
        throw new ConflictError(
          "Order fulfillment cannot proceed until customer payment succeeds"
        );
      }

      const allowed = SELLER_ORDER_TRANSITIONS[row.status] ?? [];
      if (!allowed.includes(input.status)) {
        throw new ConflictError(
          `Invalid transition from "${row.status}" to "${input.status}"`
        );
      }

      if (input.status === "SHIPPED") {
        const finalTracking = input.trackingNumber ?? row.trackingNumber;
        const finalCarrier = input.carrier ?? row.carrier;
        if (!finalTracking || !finalCarrier) {
          throw new BadRequestError(
            "Carrier and tracking number are required to mark an order shipped"
          );
        }
      }

      const now = new Date();
      const saved = await tx.sellerOrder.update({
        where: { id: row.id },
        data: {
          status: input.status,
          ...(input.trackingNumber !== undefined
            ? { trackingNumber: input.trackingNumber }
            : {}),
          ...(input.carrier !== undefined ? { carrier: input.carrier } : {}),
          ...(input.status === "ACCEPTED" ? { acceptedAt: now } : {}),
          ...(input.status === "READY_TO_SHIP"
            ? { readyToShipAt: now }
            : {}),
          ...(input.status === "SHIPPED" ? { shippedAt: now } : {}),
          ...(input.status === "DELIVERED" ? { deliveredAt: now } : {}),
          ...(input.status === "CANCELLATION_REQUESTED" && input.note
            ? { cancellationReason: input.note }
            : {}),
          statusHistory: {
            create: {
              fromStatus: row.status,
              toStatus: input.status,
              changedByUserId: actorUserId,
              note:
                input.note ??
                `Fulfillment updated to ${input.status} by seller`,
            },
          },
        },
      });

      // Settle pending earnings to AVAILABLE once the seller's portion is delivered
      if (input.status === "DELIVERED") {
        await tx.sellerTransaction.updateMany({
          where: {
            sellerOrderId: row.id,
            status: SellerTransactionStatus.PENDING,
          },
          data: {
            status: SellerTransactionStatus.AVAILABLE,
            settledAt: now,
          },
        });
      }

      // Synchronize parent Order status only if all SellerOrders on that Order have converged
      const siblingOrders = await tx.sellerOrder.findMany({
        where: { orderId: row.orderId },
        select: { status: true },
      });
      const allDelivered = siblingOrders.every(
        (s) => s.status === SellerOrderFulfillmentStatus.DELIVERED
      );
      const allShippedOrBeyond = siblingOrders.every(
        (s) =>
          s.status === SellerOrderFulfillmentStatus.SHIPPED ||
          s.status === SellerOrderFulfillmentStatus.DELIVERED
      );

      if (allDelivered && parentOrder.status !== OrderStatus.DELIVERED) {
        await tx.order.update({
          where: { id: row.orderId },
          data: {
            status: OrderStatus.DELIVERED,
            deliveredAt: now,
            statusHistory: {
              create: {
                fromStatus: parentOrder.status,
                toStatus: OrderStatus.DELIVERED,
                changedByUserId: actorUserId,
                note: "All seller fulfillments delivered",
              },
            },
          },
        });
      } else if (
        allShippedOrBeyond &&
        parentOrder.status !== OrderStatus.SHIPPED &&
        parentOrder.status !== OrderStatus.DELIVERED
      ) {
        await tx.order.update({
          where: { id: row.orderId },
          data: {
            status: OrderStatus.SHIPPED,
            shippedAt: now,
            trackingNumber: input.trackingNumber ?? row.trackingNumber,
            carrier: input.carrier ?? row.carrier,
            statusHistory: {
              create: {
                fromStatus: parentOrder.status,
                toStatus: OrderStatus.SHIPPED,
                changedByUserId: actorUserId,
                note: "Seller fulfillments shipped",
              },
            },
          },
        });
      }

      return saved;
    });

    await Promise.allSettled([
      invalidateCrmDashboardCaches(sellerId),
      recordAuditLog({
        actorUserId,
        actorRole: AuditActorRole.SELLER,
        action: `SELLER_ORDER_${input.status}`,
        entityType: "SellerOrder",
        entityId: sellerOrderId,
        metadata: {
          sellerId,
          trackingNumber: input.trackingNumber,
          carrier: input.carrier,
        },
      }),
    ]);

    if (input.status === "CANCELLATION_REQUESTED") {
      await dispatchSellerNotification({
        sellerId,
        type: SellerNotificationType.ORDER_CANCELLED,
        title: `Cancellation requested for ${updated.sellerOrderNumber}`,
        message: input.note ?? "Seller requested order cancellation review.",
        linkUrl: `/seller/orders/${updated.id}`,
      });
    }

    return updated;
  }

  async listSellerSales(sellerId: string, query: SellerSalesQuery) {
    const skip = (query.page - 1) * query.limit;
    const fromDate = query.from ? new Date(query.from) : undefined;
    const toDate = query.to ? new Date(query.to) : undefined;

    const where: Prisma.OrderItemWhereInput = {
      sellerId,
      ...(query.productId ? { productId: query.productId } : {}),
      ...(fromDate || toDate
        ? {
            createdAt: {
              ...(fromDate && !Number.isNaN(fromDate.getTime())
                ? { gte: fromDate }
                : {}),
              ...(toDate && !Number.isNaN(toDate.getTime())
                ? { lte: toDate }
                : {}),
            },
          }
        : {}),
      ...(query.search
        ? {
            OR: [
              { productName: { contains: query.search, mode: "insensitive" } },
              { sku: { contains: query.search, mode: "insensitive" } },
              {
                order: {
                  orderNumber: {
                    contains: query.search,
                    mode: "insensitive",
                  },
                },
              },
            ],
          }
        : {}),
    };

    const orderBy: Prisma.OrderItemOrderByWithRelationInput =
      query.sort === "gross_desc"
        ? { totalPrice: "desc" }
        : query.sort === "net_desc"
          ? { sellerNetAmount: "desc" }
          : { createdAt: "desc" };

    const [items, total, agg, refundDedAgg] = await Promise.all([
      prisma.orderItem.findMany({
        where,
        include: {
          order: {
            select: {
              id: true,
              orderNumber: true,
              paymentStatus: true,
              status: true,
              createdAt: true,
            },
          },
          sellerOrder: {
            select: {
              id: true,
              sellerOrderNumber: true,
            },
          },
        },
        orderBy,
        skip,
        take: query.limit,
      }),
      prisma.orderItem.count({ where }),
      prisma.orderItem.aggregate({
        where: {
          ...where,
          order: { paymentStatus: { in: ["SUCCESS", "PARTIALLY_REFUNDED", "REFUNDED"] } },
        },
        _sum: {
          totalPrice: true,
          commissionAmount: true,
          sellerNetAmount: true,
          quantity: true,
        },
      }),
      prisma.sellerTransaction.aggregate({
        where: {
          sellerId,
          type: "REFUND_DEDUCTION",
          status: { not: "REVERSED" },
        },
        _sum: { refundDeduction: true },
      }),
    ]);

    const orderIds = Array.from(new Set(items.map((i) => i.orderId)));
    const refundRequests = orderIds.length
      ? await prisma.refundRequest.findMany({
          where: {
            sellerId,
            orderId: { in: orderIds },
            status: "COMPLETED",
          },
          select: { orderId: true, amount: true },
        })
      : [];

    const refundByOrderId = new Map<string, number>();
    for (const r of refundRequests) {
      refundByOrderId.set(
        r.orderId,
        (refundByOrderId.get(r.orderId) ?? 0) + decimalToNumber(r.amount)
      );
    }

    const grossSales = decimalToNumber(agg._sum.totalPrice);
    const commission = decimalToNumber(agg._sum.commissionAmount);
    const refundDeductions = decimalToNumber(refundDedAgg._sum.refundDeduction);
    const netSales = Math.max(0, grossSales - refundDeductions);
    const netEarnings = Math.max(
      0,
      decimalToNumber(agg._sum.sellerNetAmount) - refundDeductions
    );

    return {
      sales: items.map((item) => {
        const gross = decimalToNumber(item.totalPrice);
        const comm = decimalToNumber(item.commissionAmount);
        const orderRefund = refundByOrderId.get(item.orderId) ?? 0;
        const net = decimalToNumber(item.sellerNetAmount);
        return {
          saleId: item.id,
          orderId: item.orderId,
          sellerOrderId: item.sellerOrderId,
          orderNumber: item.order.orderNumber,
          productId: item.productId,
          productName: item.productName,
          variantName: item.variantName,
          sku: item.sku,
          quantity: item.quantity,
          grossSales: gross,
          commissionRate: item.commissionRate
            ? decimalToNumber(item.commissionRate)
            : 0,
          platformCommission: comm,
          refundDeductions: orderRefund,
          netEarnings: Math.max(0, net - orderRefund),
          saleDate: item.createdAt,
          paymentStatus: item.order.paymentStatus,
        };
      }),
      summary: {
        grossSales,
        netSales,
        commission,
        refundDeductions,
        netEarnings,
        unitsSold: agg._sum.quantity ?? 0,
      },
      total,
      page: query.page,
      limit: query.limit,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    };
  }

  async adminListOrders(query: SellerOrderQuery & { sellerId?: string }) {
    const skip = (query.page - 1) * query.limit;
    const where: Prisma.SellerOrderWhereInput = {
      ...(query.sellerId ? { sellerId: query.sellerId } : {}),
      ...(query.status ? { status: query.status } : {}),
      ...(query.search
        ? {
            OR: [
              {
                sellerOrderNumber: {
                  contains: query.search,
                  mode: "insensitive",
                },
              },
              {
                order: {
                  orderNumber: {
                    contains: query.search,
                    mode: "insensitive",
                  },
                },
              },
            ],
          }
        : {}),
    };

    const [orders, total] = await Promise.all([
      prisma.sellerOrder.findMany({
        where,
        include: {
          seller: {
            select: {
              id: true,
              sellerCode: true,
              store: { select: { storeName: true } },
            },
          },
          order: {
            select: {
              orderNumber: true,
              paymentStatus: true,
              user: { select: { name: true, email: true } },
            },
          },
        },
        orderBy: { createdAt: "desc" },
        skip,
        take: query.limit,
      }),
      prisma.sellerOrder.count({ where }),
    ]);

    return {
      orders: orders.map((o) => ({
        ...o,
        subtotalAmount: decimalToNumber(o.subtotalAmount),
        commissionAmount: decimalToNumber(o.commissionAmount),
        netAmount: decimalToNumber(o.netAmount),
      })),
      total,
      page: query.page,
      limit: query.limit,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    };
  }
}

export const sellerOrderService = new SellerOrderService();
