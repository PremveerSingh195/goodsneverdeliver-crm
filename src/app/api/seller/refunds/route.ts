import { NextRequest } from "next/server";
import { jsonError, jsonSuccess } from "@/lib/api-response";
import { requireApiSeller } from "@/lib/auth-guards";
import { refundListQuerySchema } from "@/schemas/refund.schema";
import { returnRefundService } from "@/services/return-refund.service";

export async function GET(request: NextRequest) {
  try {
    const { seller } = await requireApiSeller(request);
    const sp = Object.fromEntries(request.nextUrl.searchParams.entries());
    const query = refundListQuerySchema.parse(sp);
    const result = await returnRefundService.listRefundRequests(
      query,
      seller.id
    );
    return jsonSuccess(result);
  } catch (err) {
    return jsonError(err, "GET /api/seller/refunds");
  }
}
