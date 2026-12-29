import { NextRequest } from "next/server";
import { SellerAccountStatus } from "@/generated/prisma/client";
import { jsonError, jsonSuccess } from "@/lib/api-response";
import { requireApiAdmin } from "@/lib/auth-guards";
import { adminSellerStatusActionSchema } from "@/schemas/seller.schema";
import { adminService } from "@/services/admin.service";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await requireApiAdmin(request);
    const { id } = await context.params;
    const body = await request.json();
    const input = adminSellerStatusActionSchema.parse(body);
    const updated = await adminService.changeSellerStatus({
      sellerId: id,
      adminUserId: admin.id,
      targetStatus: SellerAccountStatus.BANNED,
      reason: input.reason,
    });
    return jsonSuccess(updated, { message: "Seller permanently banned" });
  } catch (err) {
    return jsonError(err, "POST /api/admin/sellers/[id]/ban");
  }
}
