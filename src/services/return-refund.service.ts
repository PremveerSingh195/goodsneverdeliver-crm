import {
  AuditActorRole,
  InventoryMovementType,
  PaymentStatus,
  type Prisma,
  RefundRequestStatus,
  RefundStatus,
  ReturnStatus,
  SellerNotificationType,
  SellerTransactionStatus,
  SellerTransactionType,
} from "@/generated/prisma/client";
import { dispatchSellerNotification } from "@/jobs/queues";
import { recordAuditLog } from "@/lib/audit";
import {
  invalidateCrmDashboardCaches,
  invalidateStorefrontProductCaches,
} from "@/lib/cache-invalidation";
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from "@/lib/errors";
import { decimalToNumber, fromMinorUnits, toMinorUnits } from "@/lib/money";
import { prisma } from "@/lib/prisma";
import { getRazorpayBridge } from "@/lib/razorpay";
import type {
  AdminRefundProcessInput,
  RefundListQuery,
  SellerRefundResponseInput,
} from "@/schemas/refund.schema";
import type {
  AdminReturnOverrideInput,
  ReturnListQuery,
  SellerReturnActionInput,
} from "@/schemas/return.schema";

export class ReturnRefundService {
  async listReturns(
    query: ReturnListQuery,
    scopedSellerId?: string
  ) {
    const skip = (query.page - 1) * query.limit;
    const effectiveSellerId = scopedSellerId ?? query.sellerId;

    const where: Prisma.ReturnRequestWhereInput = {
      ...(effectiveSellerId ? { sellerId: effectiveSellerId } : {}),
      ...(query.status ? { status: query.status } : {}),
      ...(query.search
        ? {
            OR: [
              { returnNumber: { contains: query.search, mode: "insensitive" } },
              {
                order: {
                  orderNumber: {
                    contains: query.search,
                    mode: "insensitive",
                  },
                },
              },
              {
                product: {
                  name: { contains: query.search, mode: "insensitive" },
                },
              },
            ],
          }
        : {}),
    };

    const [rows, total] = await Promise.all([
      prisma.returnRequest.findMany({
        where,
        include: {
          order: { select: { id: true, orderNumber: true, paymentStatus: true } },
          product: { select: { id: true, name: true, sku: true } },
          seller: {
            select: {
              id: true,
              sellerCode: true,
              store: { select: { storeName: true } },
            },
          },
          customer: { select: { id: true, name: true, email: true } },
        },
        orderBy: { createdAt: "desc" },
        skip,
        take: query.limit,
      }),
      prisma.returnRequest.count({ where }),
    ]);

    return {
      returns: rows,
      total,
      page: query.page,
      limit: query.limit,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    };
  }

  async getReturnDetail(id: string, scopedSellerId?: string) {
    const ret = await prisma.returnRequest.findFirst({
      where: {
        id,
        ...(scopedSellerId ? { sellerId: scopedSellerId } : {}),
      },
      include: {
        order: {
          select: {
            id: true,
            orderNumber: true,
            paymentStatus: true,
            totalAmount: true,
            createdAt: true,
          },
        },
        orderItem: true,
        product: { select: { id: true, name: true, sku: true } },
        seller: {
          select: {
            id: true,
            sellerCode: true,
            store: { select: { storeName: true } },
          },
        },
        customer: { select: { id: true, name: true, email: true, phone: true } },
        comments: {
          orderBy: { createdAt: "asc" },
          include: { author: { select: { name: true, email: true } } },
        },
        refundRequests: {
          orderBy: { createdAt: "desc" },
        },
      },
    });

    if (!ret) {
      throw new NotFoundError("Return request not found");
    }

    return {
      ...ret,
      order: {
        ...ret.order,
        totalAmount: decimalToNumber(ret.order.totalAmount),
      },
      orderItem: ret.orderItem
        ? {
            ...ret.orderItem,
            unitPrice: decimalToNumber(ret.orderItem.unitPrice),
            totalPrice: decimalToNumber(ret.orderItem.totalPrice),
          }
        : null,
      refundRequests: ret.refundRequests.map((rf) => ({
        ...rf,
        amount: decimalToNumber(rf.amount),
      })),
    };
  }

  async sellerUpdateReturn(
    sellerId: string,
    actorUserId: string,
    returnId: string,
    input: SellerReturnActionInput
  ) {
    if (input.status === "APPROVED" || input.status === "REJECTED") {
      const settings = await prisma.platformSettings.findUnique({
        where: { id: "default" },
        select: { allowSellerDirectReturnDecision: true },
      });
      if (settings && !settings.allowSellerDirectReturnDecision) {
        throw new ForbiddenError(
          "Platform policy requires administrator approval for return decisions"
        );
      }
    }

    const updated = await prisma.$transaction(async (tx) => {
      const existing = await tx.returnRequest.findFirst({
        where: { id: returnId, sellerId },
        include: { orderItem: true },
      });
      if (!existing) {
        throw new NotFoundError("Return request not found");
      }

      const now = new Date();
      let didRestock = existing.restocked;

      if (
        (input.status === ReturnStatus.RECEIVED ||
          input.status === ReturnStatus.COMPLETED) &&
        input.restockInventory &&
        !existing.restocked
      ) {
        const variantId = existing.orderItem?.variantId ?? null;
        if (variantId) {
          const vRows = await tx.$queryRaw<
            Array<{ id: string; stockQuantity: number }>
          >`
            SELECT id, "stockQuantity" FROM "product_variants" WHERE id = ${variantId} FOR UPDATE
          `;
          const variant = vRows[0];
          if (variant) {
            await tx.productVariant.update({
              where: { id: variant.id },
              data: { stockQuantity: { increment: existing.quantity } },
            });
            await tx.inventoryMovement.create({
              data: {
                productId: existing.productId,
                variantId: variant.id,
                orderId: existing.orderId,
                actorUserId,
                type: InventoryMovementType.RETURN,
                quantityChange: existing.quantity,
                stockBefore: variant.stockQuantity,
                stockAfter: variant.stockQuantity + existing.quantity,
                reason: `Return ${existing.returnNumber} received & restocked`,
              },
            });
          }
        } else {
          const pRows = await tx.$queryRaw<
            Array<{ id: string; stockQuantity: number }>
          >`
            SELECT id, "stockQuantity" FROM "products" WHERE id = ${existing.productId} FOR UPDATE
          `;
          const product = pRows[0];
          if (product) {
            await tx.product.update({
              where: { id: product.id },
              data: { stockQuantity: { increment: existing.quantity } },
            });
            await tx.inventoryMovement.create({
              data: {
                productId: product.id,
                orderId: existing.orderId,
                actorUserId,
                type: InventoryMovementType.RETURN,
                quantityChange: existing.quantity,
                stockBefore: product.stockQuantity,
                stockAfter: product.stockQuantity + existing.quantity,
                reason: `Return ${existing.returnNumber} received & restocked`,
              },
            });
          }
        }
        didRestock = true;
      }

      const saved = await tx.returnRequest.update({
        where: { id: returnId },
        data: {
          status: input.status,
          ...(input.note ? { sellerDecisionNote: input.note } : {}),
          ...(input.status === ReturnStatus.PICKUP_SCHEDULED
            ? { pickupScheduledAt: now }
            : {}),
          ...(input.status === ReturnStatus.RECEIVED ? { receivedAt: now } : {}),
          ...(input.status === ReturnStatus.COMPLETED ? { completedAt: now } : {}),
          restocked: didRestock,
        },
      });

      if (input.note) {
        await tx.returnComment.create({
          data: {
            returnRequestId: returnId,
            authorUserId: actorUserId,
            authorRole: AuditActorRole.SELLER,
            comment: `Status updated to ${input.status}: ${input.note}`,
          },
        });
      }

      return saved;
    });

    await Promise.allSettled([
      invalidateStorefrontProductCaches(updated.productId),
      invalidateCrmDashboardCaches(sellerId),
      recordAuditLog({
        actorUserId,
        actorRole: AuditActorRole.SELLER,
        action: `RETURN_${input.status}`,
        entityType: "ReturnRequest",
        entityId: returnId,
        metadata: { sellerId, note: input.note },
      }),
    ]);

    return updated;
  }

  async adminOverrideReturn(
    adminUserId: string,
    returnId: string,
    input: AdminReturnOverrideInput
  ) {
    const existing = await prisma.returnRequest.findUnique({
      where: { id: returnId },
    });
    if (!existing) {
      throw new NotFoundError("Return request not found");
    }

    const updated = await prisma.$transaction(async (tx) => {
      const now = new Date();
      const saved = await tx.returnRequest.update({
        where: { id: returnId },
        data: {
          status: input.status,
          isAdminOverride: true,
          adminOverrideNote: input.overrideNote,
          ...(input.status === ReturnStatus.PICKUP_SCHEDULED
            ? { pickupScheduledAt: now }
            : {}),
          ...(input.status === ReturnStatus.RECEIVED ? { receivedAt: now } : {}),
          ...(input.status === ReturnStatus.COMPLETED ? { completedAt: now } : {}),
        },
      });

      await tx.returnComment.create({
        data: {
          returnRequestId: returnId,
          authorUserId: adminUserId,
          authorRole: AuditActorRole.ADMIN,
          comment: `Platform Admin Override (${input.status}): ${input.overrideNote}`,
        },
      });

      return saved;
    });

    await Promise.allSettled([
      dispatchSellerNotification({
        sellerId: existing.sellerId,
        type: SellerNotificationType.RETURN_REQUEST,
        title: `Admin override on return ${existing.returnNumber}`,
        message: `Return status set to ${input.status}. Note: ${input.overrideNote}`,
        linkUrl: `/seller/returns/${existing.id}`,
      }),
      recordAuditLog({
        actorUserId: adminUserId,
        actorRole: AuditActorRole.ADMIN,
        action: "RETURN_ADMIN_OVERRIDE",
        entityType: "ReturnRequest",
        entityId: returnId,
        metadata: { status: input.status, overrideNote: input.overrideNote },
      }),
    ]);

    return updated;
  }

  async addReturnComment(params: {
    returnId: string;
    actorUserId: string;
    actorRole: AuditActorRole;
    scopedSellerId?: string;
    comment: string;
  }) {
    const existing = await prisma.returnRequest.findFirst({
      where: {
        id: params.returnId,
        ...(params.scopedSellerId ? { sellerId: params.scopedSellerId } : {}),
      },
      select: { id: true },
    });
    if (!existing) {
      throw new NotFoundError("Return request not found");
    }

    return prisma.returnComment.create({
      data: {
        returnRequestId: params.returnId,
        authorUserId: params.actorUserId,
        authorRole: params.actorRole,
        comment: params.comment,
      },
      include: { author: { select: { name: true, email: true } } },
    });
  }

  async listRefundRequests(
    query: RefundListQuery,
    scopedSellerId?: string
  ) {
    const skip = (query.page - 1) * query.limit;
    const effectiveSellerId = scopedSellerId ?? query.sellerId;

    const where: Prisma.RefundRequestWhereInput = {
      ...(effectiveSellerId ? { sellerId: effectiveSellerId } : {}),
      ...(query.status ? { status: query.status } : {}),
      ...(query.search
        ? {
            OR: [
              { refundNumber: { contains: query.search, mode: "insensitive" } },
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

    const [rows, total] = await Promise.all([
      prisma.refundRequest.findMany({
        where,
        include: {
          order: {
            select: {
              id: true,
              orderNumber: true,
              paymentStatus: true,
              totalAmount: true,
            },
          },
          seller: {
            select: {
              id: true,
              sellerCode: true,
              store: { select: { storeName: true } },
            },
          },
          refund: {
            select: {
              id: true,
              razorpayRefundId: true,
              status: true,
              processedAt: true,
            },
          },
        },
        orderBy: { createdAt: "desc" },
        skip,
        take: query.limit,
      }),
      prisma.refundRequest.count({ where }),
    ]);

    return {
      refunds: rows.map((r) => ({
        ...r,
        amount: decimalToNumber(r.amount),
        order: {
          ...r.order,
          totalAmount: decimalToNumber(r.order.totalAmount),
        },
      })),
      total,
      page: query.page,
      limit: query.limit,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    };
  }

  async getRefundDetail(id: string, scopedSellerId?: string) {
    const refundReq = await prisma.refundRequest.findFirst({
      where: {
        id,
        ...(scopedSellerId ? { sellerId: scopedSellerId } : {}),
      },
      include: {
        order: {
          select: {
            id: true,
            orderNumber: true,
            paymentStatus: true,
            totalAmount: true,
            currency: true,
            payments: {
              orderBy: { createdAt: "desc" },
              take: 3,
              select: {
                id: true,
                status: true,
                amount: true,
                razorpayOrderId: true,
                razorpayPaymentId: true,
                paidAt: true,
              },
            },
          },
        },
        seller: {
          select: {
            id: true,
            sellerCode: true,
            store: { select: { storeName: true } },
          },
        },
        returnRequest: {
          select: { id: true, returnNumber: true, status: true, reason: true },
        },
        refund: true,
        history: {
          orderBy: { createdAt: "asc" },
          include: { actor: { select: { name: true, email: true } } },
        },
      },
    });

    if (!refundReq) {
      throw new NotFoundError("Refund request not found");
    }

    return {
      ...refundReq,
      amount: decimalToNumber(refundReq.amount),
      order: {
        ...refundReq.order,
        totalAmount: decimalToNumber(refundReq.order.totalAmount),
        payments: refundReq.order.payments.map((p) => ({
          ...p,
          amount: decimalToNumber(p.amount),
        })),
      },
      refund: refundReq.refund
        ? {
            ...refundReq.refund,
            amount: decimalToNumber(refundReq.refund.amount),
          }
        : null,
    };
  }

  /**
   * Allows a seller to respond to a refund request without ever letting them
   * directly mark refunds completed or manipulate Razorpay payments.
   */
  async sellerRespondToRefund(
    sellerId: string,
    actorUserId: string,
    refundRequestId: string,
    input: SellerRefundResponseInput
  ) {
    const existing = await prisma.refundRequest.findFirst({
      where: { id: refundRequestId, sellerId },
    });
    if (!existing) {
      throw new NotFoundError("Refund request not found");
    }
    if (
      existing.status === RefundRequestStatus.COMPLETED ||
      existing.status === RefundRequestStatus.REJECTED
    ) {
      throw new ConflictError(
        `Cannot respond to a refund already in ${existing.status} status`
      );
    }

    const nextStatus =
      existing.status === RefundRequestStatus.REQUESTED
        ? RefundRequestStatus.UNDER_REVIEW
        : existing.status;

    const updated = await prisma.$transaction(async (tx) => {
      const saved = await tx.refundRequest.update({
        where: { id: refundRequestId },
        data: {
          sellerResponse: input.response,
          status: nextStatus,
        },
      });

      await tx.refundRequestHistory.create({
        data: {
          refundRequestId,
          fromStatus: existing.status,
          toStatus: nextStatus,
          actorUserId,
          actorRole: AuditActorRole.SELLER,
          note: `Seller response${input.recommendedAction ? ` (${input.recommendedAction})` : ""}: ${input.response}`,
        },
      });

      return saved;
    });

    await recordAuditLog({
      actorUserId,
      actorRole: AuditActorRole.SELLER,
      action: "REFUND_SELLER_RESPONDED",
      entityType: "RefundRequest",
      entityId: refundRequestId,
      metadata: { sellerId, recommendedAction: input.recommendedAction },
    });

    return updated;
  }

  /**
   * Admin-only Razorpay refund execution. Calls the real backend/Razorpay payment gateway,
   * verifies the actual provider result, links the authoritative Refund record, and records
   * seller financial deductions idempotently.
   */
  async adminProcessRefund(
    adminUserId: string,
    refundRequestId: string,
    input: AdminRefundProcessInput,
    cookieHeader?: string | null
  ) {
    const reqRecord = await prisma.refundRequest.findUnique({
      where: { id: refundRequestId },
      include: {
        order: {
          include: {
            payments: {
              where: {
                status: {
                  in: [
                    PaymentStatus.SUCCESS,
                    PaymentStatus.PARTIALLY_REFUNDED,
                  ],
                },
              },
              orderBy: { createdAt: "desc" },
              take: 1,
            },
          },
        },
      },
    });

    if (!reqRecord) {
      throw new NotFoundError("Refund request not found");
    }

    if (input.action === "MARK_UNDER_REVIEW") {
      if (reqRecord.status === RefundRequestStatus.COMPLETED) {
        throw new ConflictError("Completed refund cannot move to review");
      }
      return prisma.$transaction(async (tx) => {
        const saved = await tx.refundRequest.update({
          where: { id: refundRequestId },
          data: {
            status: RefundRequestStatus.UNDER_REVIEW,
            adminNote: input.adminNote ?? reqRecord.adminNote,
          },
        });
        await tx.refundRequestHistory.create({
          data: {
            refundRequestId,
            fromStatus: reqRecord.status,
            toStatus: RefundRequestStatus.UNDER_REVIEW,
            actorUserId: adminUserId,
            actorRole: AuditActorRole.ADMIN,
            note: input.adminNote ?? "Marked under review by platform admin",
          },
        });
        return saved;
      });
    }

    if (input.action === "REJECT") {
      if (!input.adminNote || input.adminNote.trim().length < 3) {
        throw new BadRequestError("Admin note/reason is required to reject a refund");
      }
      if (reqRecord.status === RefundRequestStatus.COMPLETED) {
        throw new ConflictError("Completed refund cannot be rejected");
      }

      const rejected = await prisma.$transaction(async (tx) => {
        const saved = await tx.refundRequest.update({
          where: { id: refundRequestId },
          data: {
            status: RefundRequestStatus.REJECTED,
            adminNote: input.adminNote,
            processedByUserId: adminUserId,
            processedAt: new Date(),
          },
        });
        await tx.refundRequestHistory.create({
          data: {
            refundRequestId,
            fromStatus: reqRecord.status,
            toStatus: RefundRequestStatus.REJECTED,
            actorUserId: adminUserId,
            actorRole: AuditActorRole.ADMIN,
            note: input.adminNote,
          },
        });
        return saved;
      });

      await dispatchSellerNotification({
        sellerId: reqRecord.sellerId,
        type: SellerNotificationType.REFUND_REQUEST,
        title: `Refund ${reqRecord.refundNumber} rejected`,
        message: input.adminNote,
        linkUrl: `/seller/refunds/${reqRecord.id}`,
      });

      return rejected;
    }

    // APPROVE_AND_REFUND via real Razorpay payment backend integration
    if (reqRecord.status === RefundRequestStatus.COMPLETED) {
      throw new ConflictError("Refund request has already been completed");
    }

    const payment = reqRecord.paymentId
      ? await prisma.payment.findUnique({ where: { id: reqRecord.paymentId } })
      : reqRecord.order.payments[0];

    if (!payment || !payment.razorpayPaymentId) {
      throw new ConflictError(
        "No captured Razorpay payment found for this order to refund"
      );
    }

    const refundAmountMajor = input.amount ?? decimalToNumber(reqRecord.amount);
    if (toMinorUnits(refundAmountMajor) <= 0) {
      throw new BadRequestError("Refund amount must be positive");
    }

    const idempotencyKey = `crm_refund_${reqRecord.id}`;

    const gatewayResult = await getRazorpayBridge().createRefund({
      paymentId: payment.id,
      razorpayPaymentId: payment.razorpayPaymentId,
      amountMajor: refundAmountMajor,
      reason: reqRecord.reason,
      idempotencyKey,
      cookieHeader,
    });

    const mappedStatus: RefundRequestStatus =
      gatewayResult.status === RefundStatus.PROCESSED
        ? RefundRequestStatus.COMPLETED
        : gatewayResult.status === RefundStatus.FAILED
          ? RefundRequestStatus.FAILED
          : RefundRequestStatus.PROCESSING;

    const updated = await prisma.$transaction(async (tx) => {
      const saved = await tx.refundRequest.update({
        where: { id: refundRequestId },
        data: {
          paymentId: payment.id,
          refundId: gatewayResult.refundRecordId,
          amount: fromMinorUnits(toMinorUnits(refundAmountMajor)),
          status: mappedStatus,
          adminNote: input.adminNote ?? reqRecord.adminNote,
          processedByUserId: adminUserId,
          processedAt:
            mappedStatus === RefundRequestStatus.COMPLETED ? new Date() : null,
          failureReason:
            mappedStatus === RefundRequestStatus.FAILED
              ? "Razorpay refund failed"
              : null,
        },
      });

      await tx.refundRequestHistory.create({
        data: {
          refundRequestId,
          fromStatus: reqRecord.status,
          toStatus: mappedStatus,
          actorUserId: adminUserId,
          actorRole: AuditActorRole.ADMIN,
          note: `Razorpay refund ${gatewayResult.razorpayRefundId ?? gatewayResult.refundRecordId} (${gatewayResult.status})`,
        },
      });

      if (mappedStatus !== RefundRequestStatus.FAILED) {
        const existingDeduction = await tx.sellerTransaction.findFirst({
          where: {
            refundRequestId,
            type: SellerTransactionType.REFUND_DEDUCTION,
          },
        });
        if (!existingDeduction) {
          await tx.sellerTransaction.create({
            data: {
              sellerId: reqRecord.sellerId,
              orderId: reqRecord.orderId,
              refundRequestId,
              type: SellerTransactionType.REFUND_DEDUCTION,
              status: SellerTransactionStatus.AVAILABLE,
              grossAmount: 0,
              commissionAmount: 0,
              refundDeduction: refundAmountMajor,
              netAmount: -refundAmountMajor,
              currency: reqRecord.currency,
              description: `Refund deduction for ${reqRecord.refundNumber}`,
              referenceCode:
                gatewayResult.razorpayRefundId ?? reqRecord.refundNumber,
              settledAt: new Date(),
            },
          });
        }
      }

      return saved;
    });

    await Promise.allSettled([
      invalidateCrmDashboardCaches(reqRecord.sellerId),
      dispatchSellerNotification({
        sellerId: reqRecord.sellerId,
        type: SellerNotificationType.REFUND_REQUEST,
        title: `Refund ${reqRecord.refundNumber} ${mappedStatus.toLowerCase()}`,
        message: `Refund of ${reqRecord.currency} ${refundAmountMajor.toFixed(2)} processed with provider status: ${gatewayResult.status}.`,
        linkUrl: `/seller/refunds/${reqRecord.id}`,
      }),
      recordAuditLog({
        actorUserId: adminUserId,
        actorRole: AuditActorRole.ADMIN,
        action: "REFUND_PROCESSED_VIA_RAZORPAY",
        entityType: "RefundRequest",
        entityId: refundRequestId,
        metadata: {
          refundId: gatewayResult.refundRecordId,
          razorpayRefundId: gatewayResult.razorpayRefundId,
          providerStatus: gatewayResult.status,
          amount: refundAmountMajor,
        },
      }),
    ]);

    return updated;
  }
}

export const returnRefundService = new ReturnRefundService();
