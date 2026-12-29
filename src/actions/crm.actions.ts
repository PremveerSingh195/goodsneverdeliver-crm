"use server";

import { revalidatePath } from "next/cache";
import { ROUTES } from "@/constants/routes";
import {
  getServerAuthContext,
  requireApiAdmin,
  requireApiSeller,
} from "@/lib/auth-guards";
import { AppError } from "@/lib/errors";
import { submitSellerApplicationSchema } from "@/schemas/application.schema";
import {
  adminPlatformSettingsSchema,
  updatePayoutBankSettingsSchema,
  updateSellerProfileSchema,
  updateSellerStoreSchema,
} from "@/schemas/seller.schema";
import { adminService } from "@/services/admin.service";
import { applicationService } from "@/services/application.service";
import { sellerService } from "@/services/seller.service";

export type ActionResult<T = unknown> =
  | { success: true; data: T; message: string }
  | { success: false; error: string };

function formatActionError(err: unknown): ActionResult<never> {
  if (err instanceof AppError) {
    return { success: false, error: err.message };
  }
  if (err instanceof Error) {
    return { success: false, error: err.message };
  }
  return { success: false, error: "Unexpected error occurred" };
}

export async function submitSellerApplicationAction(
  payload: unknown
): Promise<ActionResult<{ applicationNumber: string; email: string }>> {
  try {
    const user = await getServerAuthContext();
    const input = submitSellerApplicationSchema.parse(payload);
    const created = await applicationService.submitApplication(input, user?.id);
    revalidatePath(ROUTES.becomeASeller);
    revalidatePath(ROUTES.adminApplications);
    return {
      success: true,
      data: {
        applicationNumber: created.applicationNumber,
        email: created.email,
      },
      message: `Application ${created.applicationNumber} submitted`,
    };
  } catch (err) {
    return formatActionError(err);
  }
}

export async function updateSellerProfileAction(
  payload: unknown
): Promise<ActionResult<unknown>> {
  try {
    const { seller } = await requireApiSeller();
    const input = updateSellerProfileSchema.parse(payload);
    const updated = await sellerService.updateSellerProfile(seller.id, input);
    revalidatePath(ROUTES.sellerProfile);
    revalidatePath(ROUTES.sellerSettings);
    return {
      success: true,
      data: updated,
      message: "Seller profile updated",
    };
  } catch (err) {
    return formatActionError(err);
  }
}

export async function updateSellerStoreAction(
  payload: unknown
): Promise<ActionResult<unknown>> {
  try {
    const { seller } = await requireApiSeller();
    const input = updateSellerStoreSchema.parse(payload);
    const updated = await sellerService.updateSellerStore(seller.id, input);
    revalidatePath(ROUTES.sellerStore);
    revalidatePath(ROUTES.sellerProfile);
    return {
      success: true,
      data: updated,
      message: "Store settings saved",
    };
  } catch (err) {
    return formatActionError(err);
  }
}

export async function updatePayoutBankSettingsAction(
  payload: unknown
): Promise<ActionResult<unknown>> {
  try {
    const { seller } = await requireApiSeller();
    const input = updatePayoutBankSettingsSchema.parse(payload);
    const updated = await sellerService.updatePayoutBankSettings(
      seller.id,
      input
    );
    revalidatePath(ROUTES.sellerPayouts);
    revalidatePath(ROUTES.sellerSettings);
    return {
      success: true,
      data: updated,
      message: "Encrypted payout bank settings saved",
    };
  } catch (err) {
    return formatActionError(err);
  }
}

export async function markAllSellerNotificationsReadAction(): Promise<
  ActionResult<{ updatedCount: number }>
> {
  try {
    const { seller } = await requireApiSeller();
    const result = await sellerService.markAllNotificationsRead(seller.id);
    revalidatePath(ROUTES.sellerNotifications);
    revalidatePath(ROUTES.sellerDashboard);
    return {
      success: true,
      data: result,
      message: "All notifications marked as read",
    };
  } catch (err) {
    return formatActionError(err);
  }
}

export async function adminUpdatePlatformSettingsAction(
  payload: unknown
): Promise<ActionResult<unknown>> {
  try {
    const admin = await requireApiAdmin();
    const input = adminPlatformSettingsSchema.parse(payload);
    const updated = await adminService.updatePlatformSettings(admin.id, input);
    revalidatePath(ROUTES.adminSettings);
    revalidatePath(ROUTES.adminDashboard);
    return {
      success: true,
      data: updated,
      message: "Platform settings saved",
    };
  } catch (err) {
    return formatActionError(err);
  }
}
