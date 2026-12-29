import { NextRequest } from "next/server";
import { jsonError, jsonSuccess } from "@/lib/api-response";
import { requireApiSeller } from "@/lib/auth-guards";
import { type DashboardRange, sellerService } from "@/services/seller.service";

export async function GET(request: NextRequest) {
  try {
    const { seller } = await requireApiSeller(request);
    const sp = request.nextUrl.searchParams;
    const rawRange = sp.get("range") ?? "30d";
    const range: DashboardRange = ["today", "7d", "30d", "90d", "custom"].includes(
      rawRange
    )
      ? (rawRange as DashboardRange)
      : "30d";

    const data = await sellerService.getDashboardData({
      sellerId: seller.id,
      range,
      from: sp.get("from") ?? undefined,
      to: sp.get("to") ?? undefined,
    });

    return jsonSuccess(data);
  } catch (err) {
    return jsonError(err, "GET /api/seller/dashboard");
  }
}
