import pino from "pino";
import { getServerEnv } from "./env";

const redactPaths = [
  "req.headers.authorization",
  "req.headers.cookie",
  'req.headers["x-razorpay-signature"]',
  'res.headers["set-cookie"]',
  "password",
  "newPassword",
  "currentPassword",
  "token",
  "accessToken",
  "refreshToken",
  "idToken",
  "secret",
  "apiSecret",
  "keySecret",
  "webhookSecret",
  "encryptedAccountNumber",
  "encryptedRoutingCode",
  "encryptedUpiId",
  "bankAccountNumber",
  "routingCode",
  "upiId",
  "*.password",
  "*.token",
  "*.secret",
  "*.encryptedAccountNumber",
  "*.bankAccountNumber",
];

function createRootLogger() {
  let level = "info";
  let nodeEnv = process.env.NODE_ENV ?? "development";
  try {
    const env = getServerEnv();
    level = env.IS_TEST ? "silent" : env.LOG_LEVEL;
    nodeEnv = env.NODE_ENV;
  } catch {
    level = process.env.NODE_ENV === "test" ? "silent" : "info";
  }

  return pino({
    name: "e-commerce-crm",
    level,
    redact: {
      paths: redactPaths,
      censor: "[REDACTED]",
    },
    base: { env: nodeEnv },
    timestamp: pino.stdTimeFunctions.isoTime,
  });
}

export const logger = createRootLogger();

export function createModuleLogger(moduleName: string) {
  return logger.child({ module: moduleName });
}
