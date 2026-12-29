import { NextRequest } from "next/server";
import { jsonError, jsonSuccess } from "@/lib/api-response";
import { requireApiSeller } from "@/lib/auth-guards";
import { sellerEarningsService } from "@/services/earnings.service";

export async function GET(request: NextRequest) {
  try {
    const { seller } = await requireApiSeller(request);
    const summary = await sellerEarningsService.getEarningsSummary(seller.id);
    return jsonSuccess(summary);
  } catch (err) {
    return jsonError(err, "GET /api/seller/earnings");
  }
}
