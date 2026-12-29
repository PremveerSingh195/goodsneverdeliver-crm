import { NextRequest } from "next/server";
import { jsonError, jsonSuccess } from "@/lib/api-response";
import { requireApiSeller } from "@/lib/auth-guards";
import { sellerInventoryService } from "@/services/inventory.service";

export async function GET(request: NextRequest) {
  try {
    const { seller } = await requireApiSeller(request);
    const sp = request.nextUrl.searchParams;
    const productId = sp.get("productId") ?? undefined;
    const page = Math.max(1, Number(sp.get("page") ?? 1));
    const limit = Math.min(100, Math.max(1, Number(sp.get("limit") ?? 25)));
    const result = await sellerInventoryService.listMovements(seller.id, {
      productId,
      page,
      limit,
    });
    return jsonSuccess(result);
  } catch (err) {
    return jsonError(err, "GET /api/seller/inventory/movements");
  }
}
