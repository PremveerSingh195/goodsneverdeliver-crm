import { NextRequest } from "next/server";
import { jsonError, jsonSuccess } from "@/lib/api-response";
import { requireApiAdmin } from "@/lib/auth-guards";
import { applicationService } from "@/services/application.service";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireApiAdmin(request);
    const { id } = await context.params;
    const app = await applicationService.adminGetApplication(id);
    return jsonSuccess(app);
  } catch (err) {
    return jsonError(err, "GET /api/admin/applications/[id]");
  }
}
