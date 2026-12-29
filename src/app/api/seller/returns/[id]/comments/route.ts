import { NextRequest } from "next/server";
import { AuditActorRole } from "@/generated/prisma/client";
import { jsonError, jsonSuccess } from "@/lib/api-response";
import { requireApiSeller } from "@/lib/auth-guards";
import { addReturnCommentSchema } from "@/schemas/return.schema";
import { returnRefundService } from "@/services/return-refund.service";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { seller, user } = await requireApiSeller(request);
    const { id } = await context.params;
    const body = await request.json();
    const input = addReturnCommentSchema.parse(body);
    const created = await returnRefundService.addReturnComment({
      returnId: id,
      actorUserId: user.id,
      actorRole: AuditActorRole.SELLER,
      scopedSellerId: seller.id,
      comment: input.comment,
    });
    return jsonSuccess(created, { message: "Comment added", status: 201 });
  } catch (err) {
    return jsonError(err, "POST /api/seller/returns/[id]/comments");
  }
}
