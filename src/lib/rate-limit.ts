import { TooManyRequestsError } from "./errors";
import { getReadyRedis } from "./redis";

interface MemoryBucket {
  count: number;
  resetAt: number;
}

const memoryBuckets = new Map<string, MemoryBucket>();

export async function enforceRateLimit(params: {
  key: string;
  limit: number;
  windowSeconds: number;
}): Promise<void> {
  const client = await getReadyRedis();

  if (client) {
    const redisKey = `ecommerce:crm:rl:${params.key}`;
    const count = await client.incr(redisKey);
    if (count === 1) {
      await client.expire(redisKey, params.windowSeconds);
    }
    if (count > params.limit) {
      throw new TooManyRequestsError(
        `Rate limit exceeded. Try again in ${params.windowSeconds} seconds.`
      );
    }
    return;
  }

  const now = Date.now();
  const existing = memoryBuckets.get(params.key);
  if (!existing || existing.resetAt <= now) {
    memoryBuckets.set(params.key, {
      count: 1,
      resetAt: now + params.windowSeconds * 1000,
    });
    return;
  }

  existing.count += 1;
  if (existing.count > params.limit) {
    throw new TooManyRequestsError(
      `Rate limit exceeded. Try again in ${params.windowSeconds} seconds.`
    );
  }
}

export function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0]?.trim() ?? "unknown";
  }
  return request.headers.get("x-real-ip") ?? "127.0.0.1";
}
