import { NextRequest } from "next/server";
import { jsonError, jsonSuccess } from "@/lib/api-response";
import { requireApiAdmin } from "@/lib/auth-guards";
import { BadRequestError } from "@/lib/errors";
import { applicationService } from "@/services/application.service";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await requireApiAdmin(request);
    const { id } = await context.params;
    const body = (await request.json().catch(() => ({}))) as {
      rejectionReason?: string;
      reason?: string;
      internalNotes?: string;
    };
    const rejectionReason = body.rejectionReason ?? body.reason;
    if (!rejectionReason || rejectionReason.trim().length < 5) {
      throw new BadRequestError("Rejection reason is required");
    }

    const outcome = await applicationService.adminReviewApplication(
      id,
      admin.id,
      {
        action: "REJECT",
        rejectionReason,
        internalNotes: body.internalNotes,
      }
    );
    return jsonSuccess(outcome, { message: "Seller application rejected" });
  } catch (err) {
    return jsonError(err, "POST /api/admin/sellers/[id]/reject");
  }
}
