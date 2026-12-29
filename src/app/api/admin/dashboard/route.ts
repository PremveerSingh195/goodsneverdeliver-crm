import { NextRequest } from "next/server";
import { jsonError, jsonSuccess } from "@/lib/api-response";
import { requireApiAdmin } from "@/lib/auth-guards";
import { adminService } from "@/services/admin.service";

export async function GET(request: NextRequest) {
  try {
    await requireApiAdmin(request);
    const data = await adminService.getDashboardSummary();
    return jsonSuccess(data);
  } catch (err) {
    return jsonError(err, "GET /api/admin/dashboard");
  }
}
