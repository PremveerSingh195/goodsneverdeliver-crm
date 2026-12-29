import { NextRequest } from "next/server";
import { jsonError, jsonSuccess } from "@/lib/api-response";
import { requireApiSeller } from "@/lib/auth-guards";
import { updateSellerProductSchema } from "@/schemas/product.schema";
import { sellerProductService } from "@/services/product.service";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { seller } = await requireApiSeller(request);
    const { id } = await context.params;
    const product = await sellerProductService.getProductById(seller.id, id);
    return jsonSuccess(product);
  } catch (err) {
    return jsonError(err, "GET /api/seller/products/[id]");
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
    const input = updateSellerProductSchema.parse(body);
    const updated = await sellerProductService.updateProduct(
      seller.id,
      user.id,
      id,
      input
    );
    return jsonSuccess(updated, { message: "Product updated" });
  } catch (err) {
    return jsonError(err, "PATCH /api/seller/products/[id]");
  }
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { seller } = await requireApiSeller(request);
    const { id } = await context.params;
    await sellerProductService.deleteProduct(seller.id, id);
    return jsonSuccess({ deleted: true }, { message: "Product deleted" });
  } catch (err) {
    return jsonError(err, "DELETE /api/seller/products/[id]");
  }
}
