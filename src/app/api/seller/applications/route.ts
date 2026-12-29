import { NextRequest } from "next/server";
import { jsonError, jsonSuccess } from "@/lib/api-response";
import { getServerAuthContext } from "@/lib/auth-guards";
import { assertTrustedOrigin } from "@/lib/csrf";
import { enforceRateLimit, getClientIp } from "@/lib/rate-limit";
import {
  applicationStatusLookupSchema,
  submitSellerApplicationSchema,
} from "@/schemas/application.schema";
import { applicationService } from "@/services/application.service";

export async function GET(request: NextRequest) {
  try {
    const sp = request.nextUrl.searchParams;
    const applicationNumber = sp.get("applicationNumber");
    const email = sp.get("email");

    if (applicationNumber && email) {
      const parsed = applicationStatusLookupSchema.parse({
        applicationNumber,
        email,
      });
      const result = await applicationService.lookupApplicationStatus(
        parsed.applicationNumber,
        parsed.email
      );
      return jsonSuccess(result);
    }

    const user = await getServerAuthContext(request.headers);
    if (!user) {
      return jsonSuccess([]);
    }
    const apps = await applicationService.listApplicationsForUser(
      user.id,
      user.email
    );
    return jsonSuccess(apps);
  } catch (err) {
    return jsonError(err, "GET /api/seller/applications");
  }
}

export async function POST(request: NextRequest) {
  try {
    assertTrustedOrigin(request);
    const ip = getClientIp(request);
    await enforceRateLimit({
      key: `seller-app:${ip}`,
      limit: 10,
      windowSeconds: 300,
    });

    const user = await getServerAuthContext(request.headers);
    const body = await request.json();
    const input = submitSellerApplicationSchema.parse(body);

    const created = await applicationService.submitApplication(input, user?.id);
    return jsonSuccess(created, {
      message: "Seller application submitted and queued for review",
      status: 201,
    });
  } catch (err) {
    return jsonError(err, "POST /api/seller/applications");
  }
}
