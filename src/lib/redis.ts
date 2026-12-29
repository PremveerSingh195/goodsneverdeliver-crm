import { Redis } from "ioredis";
import { getServerEnv } from "./env";
import { createModuleLogger } from "./logger";

const log = createModuleLogger("redis");

function getKeyPrefix(): string {
  return getServerEnv().IS_TEST ? "ecom:test:" : "ecom:";
}

const globalForRedis = globalThis as unknown as {
  crmRedis?: Redis;
  crmRedisAvailable?: boolean;
};

function getOrCreateRedis(): Redis {
  if (globalForRedis.crmRedis) {
    return globalForRedis.crmRedis;
  }

  const env = getServerEnv();
  const client = new Redis(env.REDIS_URL, {
    lazyConnect: true,
    connectTimeout: 3000,
    maxRetriesPerRequest: 1,
    enableReadyCheck: true,
    retryStrategy: (times) => {
      if (env.IS_TEST || times > 2) {
        return null;
      }
      return Math.min(times * 1000, 15000);
    },
  });

  client.on("ready", () => {
    globalForRedis.crmRedisAvailable = true;
  });

  client.on("error", (err: Error) => {
    globalForRedis.crmRedisAvailable = false;
    log.debug({ err: err.message }, "Redis unavailable (degraded cache mode)");
  });

  client.on("close", () => {
    globalForRedis.crmRedisAvailable = false;
  });

  globalForRedis.crmRedis = client;
  return client;
}

export async function getReadyRedis(): Promise<Redis | null> {
  const env = getServerEnv();
  if (
    env.IS_PRODUCTION &&
    /^rediss?:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/i.test(env.REDIS_URL)
  ) {
    return null;
  }
  const client = getOrCreateRedis();
  if (client.status === "ready") {
    globalForRedis.crmRedisAvailable = true;
    return client;
  }
  if (client.status === "end") {
    return null;
  }
  try {
    await client.connect();
    await client.ping();
    globalForRedis.crmRedisAvailable = true;
    return client;
  } catch {
    globalForRedis.crmRedisAvailable = false;
    return null;
  }
}

export function createBullMQConnectionOptions() {
  const env = getServerEnv();
  const parsed = new URL(env.REDIS_URL);
  const dbPath = parsed.pathname.replace("/", "");
  const db = dbPath ? Number.parseInt(dbPath, 10) : 0;

  return {
    host: parsed.hostname || "127.0.0.1",
    port: parsed.port ? Number.parseInt(parsed.port, 10) : 6379,
    ...(parsed.password ? { password: decodeURIComponent(parsed.password) } : {}),
    ...(parsed.username ? { username: decodeURIComponent(parsed.username) } : {}),
    ...(Number.isFinite(db) && db > 0 ? { db } : {}),
    ...(parsed.protocol === "rediss:" ? { tls: {} } : {}),
    maxRetriesPerRequest: null,
    enableReadyCheck: false,
  };
}

function buildKey(key: string): string {
  return `${getKeyPrefix()}${key}`;
}

export async function cacheGet<T>(key: string): Promise<T | null> {
  const client = await getReadyRedis();
  if (!client) return null;
  try {
    const raw = await client.get(buildKey(key));
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export async function cacheSet<T>(
  key: string,
  value: T,
  ttlSeconds: number
): Promise<void> {
  const client = await getReadyRedis();
  if (!client) return;
  try {
    await client.set(buildKey(key), JSON.stringify(value), "EX", ttlSeconds);
  } catch {
    // Graceful degradation
  }
}

export async function cacheDelete(...keys: string[]): Promise<void> {
  if (keys.length === 0) return;
  const client = await getReadyRedis();
  if (!client) return;
  try {
    await client.del(...keys.map(buildKey));
  } catch {
    // Graceful degradation
  }
}

export async function cacheDeleteByPattern(pattern: string): Promise<void> {
  const client = await getReadyRedis();
  if (!client) return;
  const fullPattern = buildKey(pattern);
  try {
    let cursor = "0";
    do {
      const [nextCursor, found] = await client.scan(
        cursor,
        "MATCH",
        fullPattern,
        "COUNT",
        100
      );
      cursor = nextCursor;
      if (found.length > 0) {
        await client.del(...found);
      }
    } while (cursor !== "0");
  } catch {
    // Graceful degradation
  }
}

export async function checkRedisHealth(): Promise<"up" | "down"> {
  const client = await getReadyRedis();
  if (!client) return "down";
  try {
    const pong = await client.ping();
    return pong === "PONG" ? "up" : "down";
  } catch {
    return "down";
  }
}
