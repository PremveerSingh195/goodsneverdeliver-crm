import { NextRequest } from "next/server";
import { jsonError, jsonSuccess } from "@/lib/api-response";
import { requireApiSeller } from "@/lib/auth-guards";
import { sellerProductService } from "@/services/product.service";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { seller, user } = await requireApiSeller(request);
    const { id } = await context.params;
    const copy = await sellerProductService.duplicateProduct(
      seller.id,
      user.id,
      id
    );
    return jsonSuccess(copy, {
      message: "Product duplicated as draft",
      status: 201,
    });
  } catch (err) {
    return jsonError(err, "POST /api/seller/products/[id]/duplicate");
  }
}
