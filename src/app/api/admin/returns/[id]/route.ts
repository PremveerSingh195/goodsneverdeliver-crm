import { NextRequest } from "next/server";
import { jsonError, jsonSuccess } from "@/lib/api-response";
import { requireApiAdmin } from "@/lib/auth-guards";
import { adminReturnOverrideSchema } from "@/schemas/return.schema";
import { returnRefundService } from "@/services/return-refund.service";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireApiAdmin(request);
    const { id } = await context.params;
    const detail = await returnRefundService.getReturnDetail(id);
    return jsonSuccess(detail);
  } catch (err) {
    return jsonError(err, "GET /api/admin/returns/[id]");
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await requireApiAdmin(request);
    const { id } = await context.params;
    const body = await request.json();
    const input = adminReturnOverrideSchema.parse(body);
    const updated = await returnRefundService.adminOverrideReturn(
      admin.id,
      id,
      input
    );
    return jsonSuccess(updated, { message: "Admin override applied" });
  } catch (err) {
    return jsonError(err, "PATCH /api/admin/returns/[id]");
  }
}
