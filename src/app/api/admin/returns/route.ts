import { NextRequest } from "next/server";
import { jsonError, jsonSuccess } from "@/lib/api-response";
import { requireApiAdmin } from "@/lib/auth-guards";
import { returnListQuerySchema } from "@/schemas/return.schema";
import { returnRefundService } from "@/services/return-refund.service";

export async function GET(request: NextRequest) {
  try {
    await requireApiAdmin(request);
    const sp = Object.fromEntries(request.nextUrl.searchParams.entries());
    const query = returnListQuerySchema.parse(sp);
    const result = await returnRefundService.listReturns(query);
    return jsonSuccess(result);
  } catch (err) {
    return jsonError(err, "GET /api/admin/returns");
  }
}
