import { NextRequest } from "next/server";
import { jsonError, jsonSuccess } from "@/lib/api-response";
import { requireApiSeller } from "@/lib/auth-guards";
import { sellerReturnActionSchema } from "@/schemas/return.schema";
import { returnRefundService } from "@/services/return-refund.service";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { seller } = await requireApiSeller(request);
    const { id } = await context.params;
    const result = await returnRefundService.getReturnDetail(id, seller.id);
    return jsonSuccess(result);
  } catch (err) {
    return jsonError(err, "GET /api/seller/returns/[id]");
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { seller, user } = await requireApiSeller(request);
    const { id } = await context.params;
    const body = await request.json();
    const input = sellerReturnActionSchema.parse(body);
    const updated = await returnRefundService.sellerUpdateReturn(
      seller.id,
      user.id,
      id,
      input
    );
    return jsonSuccess(updated, { message: "Return status updated" });
  } catch (err) {
    return jsonError(err, "PATCH /api/seller/returns/[id]");
  }
}
