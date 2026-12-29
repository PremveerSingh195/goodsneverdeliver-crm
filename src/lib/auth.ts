import { prismaAdapter } from "@better-auth/prisma-adapter";
import { betterAuth } from "better-auth";
import { nextCookies } from "better-auth/next-js";
import { ROLES } from "@/constants";
import { dispatchCrmEmail } from "@/jobs/queues";
import { getServerEnv } from "./env";
import { createModuleLogger } from "./logger";
import { prisma } from "./prisma";

const log = createModuleLogger("auth");
const serverEnv = getServerEnv();

export const auth = betterAuth({
  appName: "GoodsNeverDeliver Seller CRM",
  baseURL: serverEnv.BETTER_AUTH_URL,
  secret: serverEnv.BETTER_AUTH_SECRET,
  trustedOrigins: serverEnv.TRUSTED_ORIGINS_LIST,

  database: prismaAdapter(prisma, {
    provider: "postgresql",
    transaction: true,
  }),

  user: {
    additionalFields: {
      role: {
        type: "string",
        required: false,
        defaultValue: ROLES.CUSTOMER,
        input: false,
      },
      phone: {
        type: "string",
        required: false,
        input: true,
      },
      isActive: {
        type: "boolean",
        required: false,
        defaultValue: true,
        input: false,
      },
    },
  },

  emailAndPassword: {
    enabled: true,
    requireEmailVerification: true,
    minPasswordLength: 8,
    maxPasswordLength: 128,
    resetPasswordTokenExpiresIn: 60 * 60,
    revokeSessionsOnPasswordReset: true,
    sendResetPassword: async ({ user, url, token }) => {
      await dispatchCrmEmail({
        type: "password-reset",
        to: user.email,
        name: user.name,
        url,
        token,
      });
      log.info({ userId: user.id }, "CRM password reset email dispatched");
    },
  },

  emailVerification: {
    sendOnSignUp: true,
    autoSignInAfterVerification: true,
    expiresIn: 60 * 60 * 24,
    sendVerificationEmail: async ({ user, url, token }) => {
      await dispatchCrmEmail({
        type: "verification",
        to: user.email,
        name: user.name,
        url,
        token,
      });
    },
  },

  session: {
    expiresIn: 60 * 60 * 24 * 7,
    updateAge: 60 * 60 * 24,
  },

  account: {
    accountLinking: {
      enabled: true,
      trustedProviders: ["google", "email-password"],
      allowDifferentEmails: false,
    },
  },

  advanced: {
    useSecureCookies:
      serverEnv.IS_PRODUCTION && serverEnv.BETTER_AUTH_URL.startsWith("https://"),
    crossSubDomainCookies: serverEnv.COOKIE_DOMAIN
      ? {
        enabled: true,
        domain: serverEnv.COOKIE_DOMAIN,
      }
      : {
        enabled: false,
      },
    defaultCookieAttributes: {
      httpOnly: true,
      sameSite:
        serverEnv.IS_PRODUCTION &&
          serverEnv.BETTER_AUTH_URL.startsWith("https://")
          ? "none"
          : "lax",
      secure:
        serverEnv.IS_PRODUCTION &&
        serverEnv.BETTER_AUTH_URL.startsWith("https://"),
    },
  },

  plugins: [nextCookies()],
});

export type CrmBetterAuth = typeof auth;
