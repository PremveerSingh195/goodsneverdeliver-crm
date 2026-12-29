import { NextRequest } from "next/server";
import { jsonError, jsonSuccess } from "@/lib/api-response";
import { requireApiSeller } from "@/lib/auth-guards";
import { sellerRefundResponseSchema } from "@/schemas/refund.schema";
import { returnRefundService } from "@/services/return-refund.service";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { seller } = await requireApiSeller(request);
    const { id } = await context.params;
    const detail = await returnRefundService.getRefundDetail(id, seller.id);
    return jsonSuccess(detail);
  } catch (err) {
    return jsonError(err, "GET /api/seller/refunds/[id]");
  }
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { seller, user } = await requireApiSeller(request);
    const { id } = await context.params;
    const body = await request.json();
    const input = sellerRefundResponseSchema.parse(body);
    const updated = await returnRefundService.sellerRespondToRefund(
      seller.id,
      user.id,
      id,
      input
    );
    return jsonSuccess(updated, {
      message: "Refund response recorded for administrator review",
    });
  } catch (err) {
    return jsonError(err, "POST /api/seller/refunds/[id]");
  }
}
