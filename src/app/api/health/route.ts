import { NextResponse } from "next/server";
import { checkDatabaseHealth } from "@/lib/prisma";
import { checkRedisHealth } from "@/lib/redis";

export async function GET() {
  const [database, redis] = await Promise.all([
    checkDatabaseHealth(),
    checkRedisHealth(),
  ]);

  const healthy = database === "up";
  return NextResponse.json(
    {
      status: healthy ? "ok" : "degraded",
      timestamp: new Date().toISOString(),
      services: { database, redis },
    },
    { status: healthy ? 200 : 503 }
  );
}
