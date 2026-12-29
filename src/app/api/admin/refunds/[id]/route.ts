import { NextRequest } from "next/server";
import { jsonError, jsonSuccess } from "@/lib/api-response";
import { requireApiAdmin } from "@/lib/auth-guards";
import { adminRefundProcessSchema } from "@/schemas/refund.schema";
import { returnRefundService } from "@/services/return-refund.service";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireApiAdmin(request);
    const { id } = await context.params;
    const detail = await returnRefundService.getRefundDetail(id);
    return jsonSuccess(detail);
  } catch (err) {
    return jsonError(err, "GET /api/admin/refunds/[id]");
  }
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await requireApiAdmin(request);
    const { id } = await context.params;
    const body = await request.json();
    const input = adminRefundProcessSchema.parse(body);
    const result = await returnRefundService.adminProcessRefund(
      admin.id,
      id,
      input,
      request.headers.get("cookie")
    );
    return jsonSuccess(result, {
      message: "Refund request updated with payment gateway verification",
    });
  } catch (err) {
    return jsonError(err, "POST /api/admin/refunds/[id]");
  }
}
