import { NextRequest } from "next/server";
import { jsonError, jsonSuccess } from "@/lib/api-response";
import { requireApiAdmin } from "@/lib/auth-guards";
import { adminPlatformSettingsSchema } from "@/schemas/seller.schema";
import { adminService } from "@/services/admin.service";

export async function GET(request: NextRequest) {
  try {
    await requireApiAdmin(request);
    const settings = await adminService.getPlatformSettings();
    return jsonSuccess(settings);
  } catch (err) {
    return jsonError(err, "GET /api/admin/settings");
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const admin = await requireApiAdmin(request);
    const body = await request.json();
    const input = adminPlatformSettingsSchema.parse(body);
    const updated = await adminService.updatePlatformSettings(admin.id, input);
    return jsonSuccess(updated, { message: "Platform settings saved" });
  } catch (err) {
    return jsonError(err, "PATCH /api/admin/settings");
  }
}
