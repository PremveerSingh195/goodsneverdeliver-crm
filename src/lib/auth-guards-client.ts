export function getSafeCallbackUrl(
  rawUrl: string | null | undefined,
  fallback: string
): string {
  if (!rawUrl) return fallback;
  if (rawUrl.startsWith("/") && !rawUrl.startsWith("//")) {
    return rawUrl;
  }
  return fallback;
}
