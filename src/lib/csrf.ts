import { getServerEnv } from "./env";
import { ForbiddenError } from "./errors";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

function extractOrigin(value: string | null): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    return `${url.protocol}//${url.host}`.replace(/\/+$/, "");
  } catch {
    return null;
  }
}

/**
 * Validates Origin/Referer on cookie-authenticated state-changing requests.
 */
export function assertTrustedOrigin(request: Request): void {
  if (SAFE_METHODS.has(request.method)) {
    return;
  }

  const cookieHeader = request.headers.get("cookie");
  if (!cookieHeader || cookieHeader.trim().length === 0) {
    return;
  }

  const env = getServerEnv();
  const trusted = new Set(env.TRUSTED_ORIGINS_LIST);
  const requestUrlOrigin = extractOrigin(request.url);
  if (requestUrlOrigin) {
    trusted.add(requestUrlOrigin);
  }

  const origin = extractOrigin(request.headers.get("origin"));
  const referer = extractOrigin(request.headers.get("referer"));
  const effectiveOrigin = origin ?? referer;

  if (effectiveOrigin) {
    if (!trusted.has(effectiveOrigin)) {
      throw new ForbiddenError(
        "Cross-origin request blocked by CSRF protection"
      );
    }
    return;
  }

  if (env.IS_PRODUCTION) {
    throw new ForbiddenError(
      "Origin or Referer header required for authenticated mutations"
    );
  }
}
