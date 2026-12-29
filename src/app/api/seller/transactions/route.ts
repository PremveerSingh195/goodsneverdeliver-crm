import { NextRequest } from "next/server";
import { jsonError, jsonSuccess } from "@/lib/api-response";
import { requireApiSeller } from "@/lib/auth-guards";
import { sellerEarningsService } from "@/services/earnings.service";

export async function GET(request: NextRequest) {
  try {
    const { seller } = await requireApiSeller(request);
    const sp = request.nextUrl.searchParams;
    const status = sp.get("status") ?? undefined;
    const page = Math.max(1, Number(sp.get("page") ?? 1));
    const limit = Math.min(100, Math.max(1, Number(sp.get("limit") ?? 25)));
    const result = await sellerEarningsService.listTransactions(seller.id, {
      status,
      page,
      limit,
    });
    return jsonSuccess(result);
  } catch (err) {
    return jsonError(err, "GET /api/seller/transactions");
  }
}
