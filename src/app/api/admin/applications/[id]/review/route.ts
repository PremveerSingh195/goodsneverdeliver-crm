import { NextRequest } from "next/server";
import { jsonError, jsonSuccess } from "@/lib/api-response";
import { requireApiAdmin } from "@/lib/auth-guards";
import { adminReviewApplicationSchema } from "@/schemas/application.schema";
import { applicationService } from "@/services/application.service";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await requireApiAdmin(request);
    const { id } = await context.params;
    const body = await request.json();
    const input = adminReviewApplicationSchema.parse(body);
    const outcome = await applicationService.adminReviewApplication(
      id,
      admin.id,
      input
    );
    return jsonSuccess(outcome, {
      message: `Application ${outcome.kind.toLowerCase()} successfully`,
    });
  } catch (err) {
    return jsonError(err, "POST /api/admin/applications/[id]/review");
  }
}
