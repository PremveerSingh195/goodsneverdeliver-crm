import { NextRequest } from "next/server";
import { jsonError, jsonSuccess } from "@/lib/api-response";
import { requireApiSeller } from "@/lib/auth-guards";
import { sellerOrderQuerySchema } from "@/schemas/order.schema";
import { sellerOrderService } from "@/services/order.service";

export async function GET(request: NextRequest) {
  try {
    const { seller } = await requireApiSeller(request);
    const sp = Object.fromEntries(request.nextUrl.searchParams.entries());
    const query = sellerOrderQuerySchema.parse(sp);
    const result = await sellerOrderService.listSellerOrders(seller.id, query);
    return jsonSuccess(result);
  } catch (err) {
    return jsonError(err, "GET /api/seller/orders");
  }
}
