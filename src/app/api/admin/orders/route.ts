import { NextRequest } from "next/server";
import { jsonError, jsonSuccess } from "@/lib/api-response";
import { requireApiAdmin } from "@/lib/auth-guards";
import { sellerOrderQuerySchema } from "@/schemas/order.schema";
import { sellerOrderService } from "@/services/order.service";

export async function GET(request: NextRequest) {
  try {
    await requireApiAdmin(request);
    const sp = Object.fromEntries(request.nextUrl.searchParams.entries());
    const query = sellerOrderQuerySchema.parse(sp);
    const sellerId = request.nextUrl.searchParams.get("sellerId") ?? undefined;
    const result = await sellerOrderService.adminListOrders({
      ...query,
      sellerId,
    });
    return jsonSuccess(result);
  } catch (err) {
    return jsonError(err, "GET /api/admin/orders");
  }
}
