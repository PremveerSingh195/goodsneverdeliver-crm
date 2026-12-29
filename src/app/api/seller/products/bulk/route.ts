import { NextRequest } from "next/server";
import { jsonError, jsonSuccess } from "@/lib/api-response";
import { requireApiSeller } from "@/lib/auth-guards";
import { bulkProductActionSchema } from "@/schemas/product.schema";
import { sellerProductService } from "@/services/product.service";

export async function POST(request: NextRequest) {
  try {
    const { seller, user } = await requireApiSeller(request);
    const body = await request.json();
    const input = bulkProductActionSchema.parse(body);
    const result = await sellerProductService.bulkAction(
      seller.id,
      user.id,
      input
    );
    return jsonSuccess(result, { message: "Bulk action completed" });
  } catch (err) {
    return jsonError(err, "POST /api/seller/products/bulk");
  }
}
