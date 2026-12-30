import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import dotenv from "dotenv";
import { hashPassword } from "better-auth/crypto";
import { UserRole } from "../src/generated/prisma/client";

// Match Next.js env load order: .env first, then .env.local overrides.
const envPath = path.resolve(process.cwd(), ".env");
const envLocalPath = path.resolve(process.cwd(), ".env.local");
if (fs.existsSync(envPath)) {
  dotenv.config({ path: envPath });
}
if (fs.existsSync(envLocalPath)) {
  dotenv.config({ path: envLocalPath, override: true });
}

async function main(): Promise<void> {
  const email = process.env.PLATFORM_ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.PLATFORM_ADMIN_PASSWORD;
  const name = process.env.PLATFORM_ADMIN_NAME?.trim() || "Store Administrator";

  if (!email || !email.includes("@")) {
    throw new Error(
      "PLATFORM_ADMIN_EMAIL must be set to a valid email in .env or .env.local"
    );
  }
  if (!password || password.length < 8) {
    throw new Error(
      "PLATFORM_ADMIN_PASSWORD must be set (minimum 8 characters) in .env or .env.local"
    );
  }

  // Import after dotenv so getServerEnv() sees .env / .env.local values.
  const { prisma } = await import("../src/lib/prisma");

  try {
    const passwordHash = await hashPassword(password);

    let targetUser = await prisma.user.findUnique({ where: { email } });
    if (!targetUser) {
      const existingAdmins = await prisma.user.findMany({
        where: { role: UserRole.ADMIN },
        orderBy: { createdAt: "asc" },
      });
      if (existingAdmins.length === 1) {
        targetUser = existingAdmins[0];
      }
    }

    if (targetUser) {
      const userId = targetUser.id;
      const previousEmail = targetUser.email;

      await prisma.$transaction(async (tx) => {
        await tx.user.update({
          where: { id: userId },
          data: {
            email,
            name,
            role: UserRole.ADMIN,
            emailVerified: true,
            isActive: true,
          },
        });

        const credentialAccount = await tx.account.findFirst({
          where: { userId, providerId: "credential" },
        });

        if (credentialAccount) {
          await tx.account.update({
            where: { id: credentialAccount.id },
            data: { password: passwordHash, accountId: userId },
          });
        } else {
          await tx.account.create({
            data: {
              id: crypto.randomUUID(),
              userId,
              accountId: userId,
              providerId: "credential",
              password: passwordHash,
            },
          });
        }

        // Revoke old sessions so previous credentials stop working immediately.
        await tx.session.deleteMany({ where: { userId } });
      });

      console.log(
        `Updated Platform Admin account (${previousEmail} -> ${email}); previous sessions revoked.`
      );
    } else {
      const userId = crypto.randomUUID();
      await prisma.user.create({
        data: {
          id: userId,
          email,
          name,
          role: UserRole.ADMIN,
          emailVerified: true,
          isActive: true,
          accounts: {
            create: {
              id: crypto.randomUUID(),
              accountId: userId,
              providerId: "credential",
              password: passwordHash,
            },
          },
        },
      });
      console.log(`Created Platform Admin account (${email}).`);
    }
  } finally {
    await prisma.$disconnect();
  }
  process.exit(0);
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
