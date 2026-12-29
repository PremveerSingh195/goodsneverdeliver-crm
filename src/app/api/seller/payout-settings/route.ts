import { NextRequest } from "next/server";
import { jsonError, jsonSuccess } from "@/lib/api-response";
import { requireApiSeller } from "@/lib/auth-guards";
import { updatePayoutBankSettingsSchema } from "@/schemas/seller.schema";
import { sellerService } from "@/services/seller.service";

export async function PATCH(request: NextRequest) {
  try {
    const { seller } = await requireApiSeller(request);
    const body = await request.json();
    const input = updatePayoutBankSettingsSchema.parse(body);
    const updated = await sellerService.updatePayoutBankSettings(
      seller.id,
      input
    );
    return jsonSuccess(updated, { message: "Payout bank settings updated" });
  } catch (err) {
    return jsonError(err, "PATCH /api/seller/payout-settings");
  }
}
