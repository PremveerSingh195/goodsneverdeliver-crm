import { NextRequest } from "next/server";
import type { SellerAccountStatus } from "@/generated/prisma/client";
import { jsonError, jsonSuccess } from "@/lib/api-response";
import { requireApiAdmin } from "@/lib/auth-guards";
import { adminService } from "@/services/admin.service";

export async function GET(request: NextRequest) {
  try {
    await requireApiAdmin(request);
    const sp = request.nextUrl.searchParams;
    const rawStatus = sp.get("status");
    const status =
      rawStatus && ["PENDING", "ACTIVE", "SUSPENDED", "BANNED"].includes(rawStatus)
        ? (rawStatus as SellerAccountStatus)
        : undefined;
    const result = await adminService.listSellers({
      status,
      search: sp.get("search") ?? undefined,
      page: Math.max(1, Number(sp.get("page") ?? 1)),
      limit: Math.min(100, Math.max(1, Number(sp.get("limit") ?? 20))),
    });
    return jsonSuccess(result);
  } catch (err) {
    return jsonError(err, "GET /api/admin/sellers");
  }
}
