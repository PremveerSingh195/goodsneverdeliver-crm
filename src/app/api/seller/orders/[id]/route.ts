import { NextRequest } from "next/server";
import { jsonError, jsonSuccess } from "@/lib/api-response";
import { requireApiSeller } from "@/lib/auth-guards";
import { updateSellerOrderStatusSchema } from "@/schemas/order.schema";
import { sellerOrderService } from "@/services/order.service";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { seller } = await requireApiSeller(request);
    const { id } = await context.params;
    const order = await sellerOrderService.getSellerOrderDetail(seller.id, id);
    return jsonSuccess(order);
  } catch (err) {
    return jsonError(err, "GET /api/seller/orders/[id]");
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
    const input = updateSellerOrderStatusSchema.parse(body);
    const updated = await sellerOrderService.updateSellerOrderStatus(
      seller.id,
      user.id,
      id,
      input
    );
    return jsonSuccess(updated, { message: "Order fulfillment updated" });
  } catch (err) {
    return jsonError(err, "PATCH /api/seller/orders/[id]");
  }
}
