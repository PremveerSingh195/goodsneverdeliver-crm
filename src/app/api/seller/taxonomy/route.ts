import { NextRequest } from "next/server";
import { jsonError, jsonSuccess } from "@/lib/api-response";
import { requireApiSeller } from "@/lib/auth-guards";
import { sellerProductService } from "@/services/product.service";

export async function GET(request: NextRequest) {
  try {
    await requireApiSeller(request);
    const taxonomy = await sellerProductService.listTaxonomy();
    return jsonSuccess(taxonomy);
  } catch (err) {
    return jsonError(err, "GET /api/seller/taxonomy");
  }
}
