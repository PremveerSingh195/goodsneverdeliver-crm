import { NextRequest } from "next/server";
import { jsonError, jsonSuccess } from "@/lib/api-response";
import { requireApiSeller } from "@/lib/auth-guards";
import {
  adjustInventorySchema,
  inventoryQuerySchema,
} from "@/schemas/inventory.schema";
import { sellerInventoryService } from "@/services/inventory.service";

export async function GET(request: NextRequest) {
  try {
    const { seller } = await requireApiSeller(request);
    const sp = Object.fromEntries(request.nextUrl.searchParams.entries());
    const query = inventoryQuerySchema.parse(sp);
    const result = await sellerInventoryService.listInventory(seller.id, query);
    return jsonSuccess(result);
  } catch (err) {
    return jsonError(err, "GET /api/seller/inventory");
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const { seller, user } = await requireApiSeller(request);
    const body = await request.json();
    const input = adjustInventorySchema.parse(body);
    const updated = await sellerInventoryService.adjustStock(
      seller.id,
      user.id,
      input
    );
    return jsonSuccess(updated, { message: "Inventory updated successfully" });
  } catch (err) {
    return jsonError(err, "PATCH /api/seller/inventory");
  }
}
