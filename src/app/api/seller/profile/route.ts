import { NextRequest } from "next/server";
import { jsonError, jsonSuccess } from "@/lib/api-response";
import { requireApiSeller } from "@/lib/auth-guards";
import { updateSellerProfileSchema } from "@/schemas/seller.schema";
import { sellerService } from "@/services/seller.service";

export async function GET(request: NextRequest) {
  try {
    const { seller } = await requireApiSeller(request);
    const data = await sellerService.getSellerProfileAndStore(seller.id);
    return jsonSuccess(data);
  } catch (err) {
    return jsonError(err, "GET /api/seller/profile");
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const { seller } = await requireApiSeller(request);
    const body = await request.json();
    const input = updateSellerProfileSchema.parse(body);
    const updated = await sellerService.updateSellerProfile(seller.id, input);
    return jsonSuccess(updated, { message: "Seller profile updated" });
  } catch (err) {
    return jsonError(err, "PATCH /api/seller/profile");
  }
}
