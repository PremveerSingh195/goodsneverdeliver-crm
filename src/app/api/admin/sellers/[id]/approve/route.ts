import { NextRequest } from "next/server";
import { SellerAccountStatus } from "@/generated/prisma/client";
import { jsonError, jsonSuccess } from "@/lib/api-response";
import { requireApiAdmin } from "@/lib/auth-guards";
import { prisma } from "@/lib/prisma";
import { adminService } from "@/services/admin.service";
import { applicationService } from "@/services/application.service";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await requireApiAdmin(request);
    const { id } = await context.params;
    const body = (await request.json().catch(() => ({}))) as {
      internalNotes?: string;
      commissionRateOverride?: number | null;
      reason?: string;
    };

    const app = await prisma.sellerApplication.findUnique({
      where: { id },
      select: { id: true },
    });

    if (app) {
      const outcome = await applicationService.adminReviewApplication(
        id,
        admin.id,
        {
          action: "APPROVE",
          internalNotes: body.internalNotes,
          commissionRateOverride: body.commissionRateOverride,
        }
      );
      return jsonSuccess(outcome, {
        message: "Seller application approved and account activated",
      });
    }

    const updated = await adminService.changeSellerStatus({
      sellerId: id,
      adminUserId: admin.id,
      targetStatus: SellerAccountStatus.ACTIVE,
      reason: body.reason ?? "Seller account approved and activated by admin",
    });
    return jsonSuccess(updated, { message: "Seller account activated" });
  } catch (err) {
    return jsonError(err, "POST /api/admin/sellers/[id]/approve");
  }
}
