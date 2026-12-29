import { NextRequest } from "next/server";
import { jsonError, jsonSuccess } from "@/lib/api-response";
import { requireApiSeller } from "@/lib/auth-guards";
import {
  createSellerProductSchema,
  sellerProductListQuerySchema,
} from "@/schemas/product.schema";
import { sellerProductService } from "@/services/product.service";

export async function GET(request: NextRequest) {
  try {
    const { seller } = await requireApiSeller(request);
    const sp = Object.fromEntries(request.nextUrl.searchParams.entries());
    const query = sellerProductListQuerySchema.parse(sp);
    const result = await sellerProductService.listProducts(seller.id, query);
    return jsonSuccess(result);
  } catch (err) {
    return jsonError(err, "GET /api/seller/products");
  }
}

export async function POST(request: NextRequest) {
  try {
    const { seller, user } = await requireApiSeller(request);
    const body = await request.json();
    const input = createSellerProductSchema.parse(body);
    const created = await sellerProductService.createProduct(
      seller.id,
      user.id,
      input
    );
    return jsonSuccess(created, {
      message: "Product saved successfully",
      status: 201,
    });
  } catch (err) {
    return jsonError(err, "POST /api/seller/products");
  }
}
