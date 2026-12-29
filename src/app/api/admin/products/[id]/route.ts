import { NextRequest } from "next/server";
import { jsonError, jsonSuccess } from "@/lib/api-response";
import { requireApiAdmin } from "@/lib/auth-guards";
import { adminModerateProductSchema } from "@/schemas/product.schema";
import { adminService } from "@/services/admin.service";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await requireApiAdmin(request);
    const { id } = await context.params;
    const body = await request.json();
    const input = adminModerateProductSchema.parse(body);
    const updated = await adminService.moderateProduct(id, admin.id, input);
    return jsonSuccess(updated, { message: "Product moderation applied" });
  } catch (err) {
    return jsonError(err, "PATCH /api/admin/products/[id]");
  }
}
