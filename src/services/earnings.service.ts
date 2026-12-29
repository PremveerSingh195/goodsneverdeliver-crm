import { prisma } from "@/lib/prisma";
import { decimalToNumber } from "@/lib/money";

export class SellerEarningsService {
  async getEarningsSummary(sellerId: string) {
    const [transactions, payouts, seller] = await Promise.all([
      prisma.sellerTransaction.findMany({
        where: { sellerId, status: { not: "REVERSED" } },
      }),
      prisma.sellerPayout.findMany({
        where: { sellerId },
        orderBy: { createdAt: "desc" },
      }),
      prisma.seller.findUnique({
        where: { id: sellerId },
        select: {
          commissionRateOverride: true,
          profile: {
            select: {
              bankName: true,
              bankAccountHolder: true,
              accountNumberLast4: true,
              payoutSchedule: true,
            },
          },
        },
      }),
    ]);

    const platformSettings = await prisma.platformSettings.findUnique({
      where: { id: "default" },
      select: { defaultCommissionPct: true },
    });

    const totalGrossSales = transactions.reduce(
      (sum, t) => sum + decimalToNumber(t.grossAmount),
      0
    );
    const platformCommission = transactions.reduce(
      (sum, t) => sum + decimalToNumber(t.commissionAmount),
      0
    );
    const refundDeductions = transactions.reduce(
      (sum, t) => sum + decimalToNumber(t.refundDeduction),
      0
    );
    const netEarnings = transactions.reduce(
      (sum, t) => sum + decimalToNumber(t.netAmount),
      0
    );
    const pendingBalance = transactions
      .filter((t) => t.status === "PENDING")
      .reduce((sum, t) => sum + decimalToNumber(t.netAmount), 0);
    const availableBalance = Math.max(
      0,
      transactions
        .filter((t) => t.status === "AVAILABLE")
        .reduce((sum, t) => sum + decimalToNumber(t.netAmount), 0)
    );
    const paidBalance = payouts
      .filter((p) => p.status === "PAID")
      .reduce((sum, p) => sum + decimalToNumber(p.amount), 0);

    return {
      summary: {
        totalGrossSales,
        platformCommission,
        refundDeductions,
        netEarnings,
        pendingBalance,
        availableBalance,
        paidBalance,
        effectiveCommissionPct:
          seller?.commissionRateOverride !== null &&
          seller?.commissionRateOverride !== undefined
            ? decimalToNumber(seller.commissionRateOverride)
            : platformSettings
              ? decimalToNumber(platformSettings.defaultCommissionPct)
              : 10,
      },
      payoutAccount: seller?.profile
        ? {
            bankName: seller.profile.bankName,
            bankAccountHolder: seller.profile.bankAccountHolder,
            maskedAccountNumber: seller.profile.accountNumberLast4
              ? `••••••${seller.profile.accountNumberLast4}`
              : null,
            payoutSchedule: seller.profile.payoutSchedule,
          }
        : null,
    };
  }

  async listTransactions(
    sellerId: string,
    query: { status?: string; page: number; limit: number }
  ) {
    const skip = (query.page - 1) * query.limit;
    const where = {
      sellerId,
      ...(query.status ? { status: query.status as never } : {}),
    };

    const [rows, total] = await Promise.all([
      prisma.sellerTransaction.findMany({
        where,
        include: {
          order: { select: { id: true, orderNumber: true } },
          sellerOrder: { select: { id: true, sellerOrderNumber: true } },
          payout: { select: { id: true, payoutNumber: true, status: true } },
        },
        orderBy: { createdAt: "desc" },
        skip,
        take: query.limit,
      }),
      prisma.sellerTransaction.count({ where }),
    ]);

    return {
      transactions: rows.map((t) => ({
        ...t,
        grossAmount: decimalToNumber(t.grossAmount),
        commissionAmount: decimalToNumber(t.commissionAmount),
        refundDeduction: decimalToNumber(t.refundDeduction),
        netAmount: decimalToNumber(t.netAmount),
      })),
      total,
      page: query.page,
      limit: query.limit,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    };
  }

  async listPayouts(
    sellerId: string,
    query: { page: number; limit: number }
  ) {
    const skip = (query.page - 1) * query.limit;
    const where = { sellerId };

    const [rows, total] = await Promise.all([
      prisma.sellerPayout.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip,
        take: query.limit,
      }),
      prisma.sellerPayout.count({ where }),
    ]);

    return {
      payouts: rows.map((p) => ({
        ...p,
        amount: decimalToNumber(p.amount),
      })),
      total,
      page: query.page,
      limit: query.limit,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    };
  }
}

export const sellerEarningsService = new SellerEarningsService();
