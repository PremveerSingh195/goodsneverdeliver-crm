import fs from "node:fs";
import path from "node:path";
import { PrismaPg } from "@prisma/adapter-pg";
import pg from "pg";
import { PrismaClient } from "@/generated/prisma/client";
import { getServerEnv } from "./env";
import { createModuleLogger } from "./logger";

const log = createModuleLogger("database");

const globalForPrisma = globalThis as unknown as {
  crmPrismaPool?: pg.Pool;
  crmPrisma?: PrismaClient;
};

function resolveCaCertPath(explicitPath?: string | null): string | null {
  const candidates = [
    ...(explicitPath ? [path.resolve(process.cwd(), explicitPath)] : []),
    path.resolve(process.cwd(), "certs/global-bundle.pem"),
  ];

  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }
  return null;
}

/**
 * Builds a pg.Pool config with verified TLS for AWS RDS (and any sslmode=require/verify-*
 * PostgreSQL URL), keeping local non-TLS Postgres URLs (e.g. test DB) unaffected.
 */
function buildPoolConfig(
  rawUrl: string,
  isProduction: boolean
): pg.PoolConfig {
  const baseConfig: pg.PoolConfig = {
    connectionString: rawUrl,
    max: isProduction ? 15 : 10,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 15000,
  };

  try {
    const parsed = new URL(rawUrl);
    const sslMode = parsed.searchParams.get("sslmode")?.toLowerCase();
    const sslRootCert = parsed.searchParams.get("sslrootcert");
    const isAwsRds = parsed.hostname.endsWith(".rds.amazonaws.com");
    const wantsVerifiedSsl =
      isAwsRds ||
      sslMode === "verify-full" ||
      sslMode === "verify-ca" ||
      sslMode === "require";

    if (!wantsVerifiedSsl || sslMode === "disable") {
      return baseConfig;
    }

    const caPath = resolveCaCertPath(sslRootCert);
    if (!caPath) {
      if (isAwsRds || sslMode === "verify-full" || sslMode === "verify-ca") {
        throw new Error(
          `AWS RDS / TLS CA certificate bundle not found (checked ${sslRootCert ?? "certs/global-bundle.pem"})`
        );
      }
      return {
        ...baseConfig,
        ssl: { rejectUnauthorized: true },
      };
    }

    // Strip sslmode/sslrootcert so pg-connection-string does not override the explicit ssl object.
    parsed.searchParams.delete("sslmode");
    parsed.searchParams.delete("sslrootcert");

    return {
      ...baseConfig,
      connectionString: parsed.toString(),
      ssl: {
        ca: fs.readFileSync(caPath, "utf8"),
        rejectUnauthorized: true,
      },
    };
  } catch (err) {
    if (
      err instanceof Error &&
      err.message.includes("CA certificate bundle not found")
    ) {
      throw err;
    }
    return baseConfig;
  }
}

function createPrismaClient(): PrismaClient {
  const env = getServerEnv();
  const connectionString =
    env.IS_TEST && env.TEST_DATABASE_URL
      ? env.TEST_DATABASE_URL
      : env.DATABASE_URL;

  const pool =
    globalForPrisma.crmPrismaPool ??
    new pg.Pool(buildPoolConfig(connectionString, env.IS_PRODUCTION));

  pool.on("error", (err) => {
    log.error({ err }, "Unexpected PostgreSQL pool error");
  });

  const adapter = new PrismaPg(pool);
  const client = new PrismaClient({
    adapter,
    transactionOptions: {
      maxWait: 15000,
      timeout: 30000,
    },
    log: env.IS_DEVELOPMENT ? ["error", "warn"] : ["error"],
  });

  if (!env.IS_PRODUCTION) {
    globalForPrisma.crmPrismaPool = pool;
    globalForPrisma.crmPrisma = client;
  }

  return client;
}

export const prisma: PrismaClient =
  globalForPrisma.crmPrisma ?? createPrismaClient();

export async function checkDatabaseHealth(): Promise<"up" | "down"> {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return "up";
  } catch {
    return "down";
  }
}
