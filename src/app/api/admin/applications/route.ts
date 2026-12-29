import { NextRequest } from "next/server";
import { jsonError, jsonSuccess } from "@/lib/api-response";
import { requireApiAdmin } from "@/lib/auth-guards";
import { adminListApplicationsQuerySchema } from "@/schemas/application.schema";
import { applicationService } from "@/services/application.service";

export async function GET(request: NextRequest) {
  try {
    await requireApiAdmin(request);
    const sp = Object.fromEntries(request.nextUrl.searchParams.entries());
    const query = adminListApplicationsQuerySchema.parse(sp);
    const result = await applicationService.adminListApplications(query);
    return jsonSuccess(result);
  } catch (err) {
    return jsonError(err, "GET /api/admin/applications");
  }
}
