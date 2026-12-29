import { NextRequest } from "next/server";
import { z } from "zod";
import { jsonError, jsonSuccess } from "@/lib/api-response";
import { requireApiSeller } from "@/lib/auth-guards";
import { sellerService } from "@/services/seller.service";

const markReadSchema = z.object({
  notificationId: z.string().uuid().optional(),
  markAll: z.boolean().optional(),
});

export async function GET(request: NextRequest) {
  try {
    const { seller } = await requireApiSeller(request);
    const sp = request.nextUrl.searchParams;
    const unreadOnly = sp.get("unreadOnly") === "true";
    const page = Math.max(1, Number(sp.get("page") ?? 1));
    const limit = Math.min(100, Math.max(1, Number(sp.get("limit") ?? 25)));
    const result = await sellerService.listNotifications(seller.id, {
      unreadOnly,
      page,
      limit,
    });
    return jsonSuccess(result);
  } catch (err) {
    return jsonError(err, "GET /api/seller/notifications");
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const { seller } = await requireApiSeller(request);
    const body = await request.json();
    const input = markReadSchema.parse(body);

    if (input.markAll) {
      const res = await sellerService.markAllNotificationsRead(seller.id);
      return jsonSuccess(res, { message: "All notifications marked as read" });
    }
    if (input.notificationId) {
      const updated = await sellerService.markNotificationRead(
        seller.id,
        input.notificationId
      );
      return jsonSuccess(updated, { message: "Notification marked as read" });
    }

    return jsonSuccess({ updatedCount: 0 });
  } catch (err) {
    return jsonError(err, "PATCH /api/seller/notifications");
  }
}
