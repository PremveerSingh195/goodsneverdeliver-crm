import Razorpay from "razorpay";
import { PaymentStatus, RefundStatus, type Prisma } from "@/generated/prisma/client";
import { getServerEnv } from "./env";
import {
  BadRequestError,
  ConflictError,
  ExternalServiceError,
  NotFoundError,
  PaymentError,
} from "./errors";
import { createModuleLogger } from "./logger";
import { fromMinorUnits, toMinorUnits } from "./money";
import { prisma } from "./prisma";

const log = createModuleLogger("razorpay-bridge");

export interface RazorpayRefundApiResponse {
  id: string;
  payment_id: string;
  amount: number;
  currency: string;
  status: string;
}

export interface RazorpayBridgeAdapter {
  createRefund(params: {
    paymentId: string;
    razorpayPaymentId: string;
    amountMajor: number;
    reason: string;
    idempotencyKey: string;
    cookieHeader?: string | null;
  }): Promise<{
    refundRecordId: string;
    razorpayRefundId: string | null;
    status: RefundStatus;
    viaBackend: boolean;
  }>;
  fetchRefundStatus(razorpayRefundId: string): Promise<{
    id: string;
    status: string;
    amount: number;
    currency: string;
  }>;
}

let cachedRazorpayClient: Razorpay | null = null;

function getDirectRazorpayClient(): Razorpay {
  const env = getServerEnv();
  if (!env.RAZORPAY_ENABLED) {
    throw new ExternalServiceError(
      "Razorpay is not configured. Configure RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET or ensure e-commerce-backend is running with Razorpay credentials."
    );
  }
  if (!cachedRazorpayClient) {
    cachedRazorpayClient = new Razorpay({
      key_id: env.RAZORPAY_KEY_ID!,
      key_secret: env.RAZORPAY_KEY_SECRET!,
    });
  }
  return cachedRazorpayClient;
}

const defaultBridge: RazorpayBridgeAdapter = {
  async createRefund(params) {
    const env = getServerEnv();

    // 1. Primary path: execute refund via authoritative e-commerce-backend payment endpoint
    if (params.cookieHeader) {
      try {
        const res = await fetch(
          `${env.BACKEND_INTERNAL_URL}/api/v1/payments/${params.paymentId}/refund`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Cookie: params.cookieHeader,
              Origin: env.BETTER_AUTH_URL,
            },
            body: JSON.stringify({
              amount: params.amountMajor,
              reason: params.reason,
              idempotencyKey: params.idempotencyKey,
            }),
          }
        );

        const payload = (await res.json().catch(() => null)) as {
          success?: boolean;
          message?: string;
          error?: string;
          data?: {
            refunds?: Array<{
              id: string;
              razorpayRefundId: string | null;
              status: RefundStatus;
              amount: number;
            }>;
          };
        } | null;

        if (res.ok && payload?.success) {
          const dbRefund = await prisma.refund.findUnique({
            where: { idempotencyKey: params.idempotencyKey },
          });
          if (dbRefund) {
            return {
              refundRecordId: dbRefund.id,
              razorpayRefundId: dbRefund.razorpayRefundId,
              status: dbRefund.status,
              viaBackend: true,
            };
          }
        } else if (res.status >= 400 && res.status < 500) {
          throw new PaymentError(
            payload?.error ??
              payload?.message ??
              `Backend refund rejected (${res.status})`,
            [],
            res.status
          );
        } else if (res.status >= 500) {
          throw new ExternalServiceError(
            payload?.error ??
              payload?.message ??
              `Payment backend returned ${res.status} while processing refund`
          );
        }
      } catch (err) {
        if (err instanceof PaymentError || err instanceof ExternalServiceError) {
          throw err;
        }
        log.warn(
          { err: err instanceof Error ? err.message : err },
          "e-commerce-backend unreachable for refund; attempting direct Razorpay SDK fallback"
        );
      }
    }

    // 2. Fallback path: call real Razorpay SDK directly if e-commerce-backend is offline
    const payment = await prisma.payment.findUnique({
      where: { id: params.paymentId },
      include: { refunds: true },
    });
    if (!payment) {
      throw new NotFoundError("Payment record not found");
    }
    if (
      payment.status !== PaymentStatus.SUCCESS &&
      payment.status !== PaymentStatus.PARTIALLY_REFUNDED
    ) {
      throw new ConflictError(
        `Cannot refund payment in "${payment.status}" status`
      );
    }
    if (!payment.razorpayPaymentId) {
      throw new ConflictError("Payment does not have a Razorpay payment ID");
    }

    const totalPaidMinor = toMinorUnits(payment.amount);
    const refundedMinor = payment.refunds
      .filter((r) => r.status !== RefundStatus.FAILED)
      .reduce((sum, r) => sum + toMinorUnits(r.amount), 0);
    const remainingMinor = totalPaidMinor - refundedMinor;
    const requestedMinor = toMinorUnits(params.amountMajor);

    if (requestedMinor <= 0 || requestedMinor > remainingMinor) {
      throw new BadRequestError(
        `Invalid refund amount. Maximum refundable amount is ${fromMinorUnits(remainingMinor)}`
      );
    }

    const existingIdempotent = await prisma.refund.findUnique({
      where: { idempotencyKey: params.idempotencyKey },
    });
    if (existingIdempotent) {
      return {
        refundRecordId: existingIdempotent.id,
        razorpayRefundId: existingIdempotent.razorpayRefundId,
        status: existingIdempotent.status,
        viaBackend: false,
      };
    }

    const client = getDirectRazorpayClient();
    let rpRefund: RazorpayRefundApiResponse;
    try {
      const created = await client.payments.refund(params.razorpayPaymentId, {
        amount: requestedMinor,
        notes: {
          orderId: payment.orderId,
          reason: params.reason,
        },
      });
      rpRefund = {
        id: created.id,
        payment_id: created.payment_id,
        amount: Number(created.amount ?? requestedMinor),
        currency: created.currency,
        status: created.status,
      };
    } catch (err) {
      throw new PaymentError(
        `Razorpay refund failed: ${err instanceof Error ? err.message : "Unknown error"}`,
        [],
        502
      );
    }

    const nextTotalRefunded = refundedMinor + requestedMinor;
    const nextPaymentStatus =
      nextTotalRefunded >= totalPaidMinor
        ? PaymentStatus.REFUNDED
        : PaymentStatus.PARTIALLY_REFUNDED;

    const refundStatus =
      rpRefund.status === "processed"
        ? RefundStatus.PROCESSED
        : RefundStatus.PENDING;

    const savedRefund = await prisma.$transaction(async (tx) => {
      const refund = await tx.refund.create({
        data: {
          paymentId: payment.id,
          orderId: payment.orderId,
          razorpayRefundId: rpRefund.id,
          idempotencyKey: params.idempotencyKey,
          amount: fromMinorUnits(requestedMinor),
          currency: payment.currency,
          reason: params.reason,
          status: refundStatus,
          processedAt: refundStatus === RefundStatus.PROCESSED ? new Date() : null,
          metadata: rpRefund as unknown as Prisma.InputJsonValue,
        },
      });

      await tx.payment.update({
        where: { id: payment.id },
        data: {
          status: nextPaymentStatus,
          transactions: {
            create: {
              eventType: "REFUND_INITIATED",
              providerEventId: `refund:${rpRefund.id}`,
              status: rpRefund.status,
              amount: fromMinorUnits(requestedMinor),
              currency: payment.currency,
              rawPayload: rpRefund as unknown as Prisma.InputJsonValue,
            },
          },
        },
      });

      await tx.order.update({
        where: { id: payment.orderId },
        data: { paymentStatus: nextPaymentStatus },
      });

      return refund;
    });

    return {
      refundRecordId: savedRefund.id,
      razorpayRefundId: savedRefund.razorpayRefundId,
      status: savedRefund.status,
      viaBackend: false,
    };
  },

  async fetchRefundStatus(razorpayRefundId) {
    const client = getDirectRazorpayClient();
    const res = await client.refunds.fetch(razorpayRefundId);
    return {
      id: res.id,
      status: res.status,
      amount: Number(res.amount ?? 0),
      currency: res.currency,
    };
  },
};

let activeBridge: RazorpayBridgeAdapter = defaultBridge;

export function setRazorpayBridge(bridge: RazorpayBridgeAdapter): void {
  activeBridge = bridge;
}

export function resetRazorpayBridge(): void {
  activeBridge = defaultBridge;
}

export function getRazorpayBridge(): RazorpayBridgeAdapter {
  return activeBridge;
}
