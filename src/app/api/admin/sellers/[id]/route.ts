import { NextRequest } from "next/server";
import { jsonError, jsonSuccess } from "@/lib/api-response";
import { requireApiAdmin } from "@/lib/auth-guards";
import { adminUpdateSellerSchema } from "@/schemas/seller.schema";
import { adminService } from "@/services/admin.service";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireApiAdmin(request);
    const { id } = await context.params;
    const detail = await adminService.getSellerDetail(id);
    return jsonSuccess(detail);
  } catch (err) {
    return jsonError(err, "GET /api/admin/sellers/[id]");
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await requireApiAdmin(request);
    const { id } = await context.params;
    const body = await request.json();
    const input = adminUpdateSellerSchema.parse(body);
    const updated = await adminService.updateSeller(id, admin.id, input);
    return jsonSuccess(updated, { message: "Seller updated" });
  } catch (err) {
    return jsonError(err, "PATCH /api/admin/sellers/[id]");
  }
}
