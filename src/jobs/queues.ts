import { type JobsOptions, Queue, type Job } from "bullmq";
import { QUEUE_NAMES } from "@/constants";
import type { Prisma, SellerNotificationType } from "@/generated/prisma/client";
import { getServerEnv } from "@/lib/env";
import { createModuleLogger } from "@/lib/logger";
import { prisma } from "@/lib/prisma";
import { createBullMQConnectionOptions, getReadyRedis } from "@/lib/redis";
import { sendTransactionalEmail } from "@/lib/resend";
import { sha256Hex } from "@/lib/crypto";
import {
  renderAdminNewApplicationEmail,
  renderApplicationApprovedEmail,
  renderApplicationConfirmationEmail,
  renderApplicationRejectedEmail,
  renderPasswordResetEmail,
  renderSellerLifecycleEmail,
  renderVerificationEmail,
} from "./templates";

const log = createModuleLogger("crm-jobs");

export type CrmEmailJobPayload =
  | {
      type: "password-reset";
      to: string;
      name: string;
      url: string;
      token: string;
    }
  | {
      type: "verification";
      to: string;
      name: string;
      url: string;
      token: string;
    }
  | {
      type: "application-confirmation";
      to: string;
      fullName: string;
      businessName: string;
      applicationNumber: string;
      statusUrl: string;
    }
  | {
      type: "admin-new-application";
      to: string;
      applicationId: string;
      applicationNumber: string;
      businessName: string;
      storeName: string;
      applicantEmail: string;
      reviewUrl: string;
    }
  | {
      type: "application-approved";
      to: string;
      fullName: string;
      storeName: string;
      sellerCode: string;
      sellerId: string;
      dashboardUrl: string;
    }
  | {
      type: "application-rejected";
      to: string;
      fullName: string;
      businessName: string;
      applicationId: string;
      applicationNumber: string;
      reason: string;
    }
  | {
      type: "seller-lifecycle";
      to: string;
      subject: string;
      title: string;
      recipientName: string;
      message: string;
      reason?: string;
      idempotencyKey: string;
    };

export interface CrmNotificationJobPayload {
  sellerId: string;
  type: SellerNotificationType;
  title: string;
  message: string;
  linkUrl?: string;
  metadata?: Record<string, unknown>;
  alsoSendEmail?: {
    to: string;
    recipientName: string;
    subject: string;
  };
}

const DEFAULT_JOB_OPTIONS: JobsOptions = {
  attempts: 5,
  backoff: { type: "exponential", delay: 2000 },
  removeOnComplete: { count: 500, age: 86400 },
  removeOnFail: { count: 1000, age: 604800 },
};

const globalQueues = globalThis as unknown as {
  crmEmailQueue?: Queue<CrmEmailJobPayload>;
  crmNotificationQueue?: Queue<CrmNotificationJobPayload>;
};

function getEmailQueue(): Queue<CrmEmailJobPayload> {
  if (!globalQueues.crmEmailQueue) {
    globalQueues.crmEmailQueue = new Queue<CrmEmailJobPayload>(
      QUEUE_NAMES.CRM_EMAIL,
      {
        connection: createBullMQConnectionOptions(),
        defaultJobOptions: DEFAULT_JOB_OPTIONS,
      }
    );
  }
  return globalQueues.crmEmailQueue;
}

function getNotificationQueue(): Queue<CrmNotificationJobPayload> {
  if (!globalQueues.crmNotificationQueue) {
    globalQueues.crmNotificationQueue = new Queue<CrmNotificationJobPayload>(
      QUEUE_NAMES.CRM_NOTIFICATION,
      {
        connection: createBullMQConnectionOptions(),
        defaultJobOptions: DEFAULT_JOB_OPTIONS,
      }
    );
  }
  return globalQueues.crmNotificationQueue;
}

export async function processCrmEmailPayload(
  data: CrmEmailJobPayload
): Promise<void> {
  switch (data.type) {
    case "password-reset": {
      if (!getServerEnv().IS_PRODUCTION) {
        log.info(
          { to: data.to, actionUrl: data.url },
          "[DEV] CRM password reset URL"
        );
      }
      const rendered = renderPasswordResetEmail({
        name: data.name,
        url: data.url,
      });
      await sendTransactionalEmail({
        to: data.to,
        template: "password-reset",
        ...rendered,
        idempotencyKey: `crm:reset:${sha256Hex(data.token)}`,
      });
      return;
    }
    case "verification": {
      const rendered = renderVerificationEmail({
        name: data.name,
        url: data.url,
      });
      await sendTransactionalEmail({
        to: data.to,
        template: "verification",
        ...rendered,
        idempotencyKey: `crm:verify:${sha256Hex(data.token)}`,
      });
      return;
    }
    case "application-confirmation": {
      const rendered = renderApplicationConfirmationEmail(data);
      await sendTransactionalEmail({
        to: data.to,
        template: "application-confirmation",
        ...rendered,
        idempotencyKey: `crm:app-confirm:${data.applicationNumber}`,
      });
      return;
    }
    case "admin-new-application": {
      const rendered = renderAdminNewApplicationEmail(data);
      await sendTransactionalEmail({
        to: data.to,
        template: "admin-new-application",
        ...rendered,
        idempotencyKey: `crm:admin-app:${data.applicationId}`,
      });
      return;
    }
    case "application-approved": {
      const rendered = renderApplicationApprovedEmail(data);
      await sendTransactionalEmail({
        to: data.to,
        template: "application-approved",
        ...rendered,
        idempotencyKey: `crm:app-approved:${data.sellerId}`,
      });
      return;
    }
    case "application-rejected": {
      const rendered = renderApplicationRejectedEmail(data);
      await sendTransactionalEmail({
        to: data.to,
        template: "application-rejected",
        ...rendered,
        idempotencyKey: `crm:app-rejected:${data.applicationId}`,
      });
      return;
    }
    case "seller-lifecycle": {
      const rendered = renderSellerLifecycleEmail(data);
      await sendTransactionalEmail({
        to: data.to,
        template: "seller-lifecycle",
        ...rendered,
        idempotencyKey: data.idempotencyKey,
      });
    }
  }
}

export async function processCrmNotificationPayload(
  data: CrmNotificationJobPayload
): Promise<void> {
  await prisma.sellerNotification.create({
    data: {
      sellerId: data.sellerId,
      type: data.type,
      title: data.title,
      message: data.message,
      linkUrl: data.linkUrl ?? null,
      metadata: (data.metadata ?? undefined) as
        | Prisma.InputJsonValue
        | undefined,
    },
  });

  if (data.alsoSendEmail) {
    const settings = await prisma.platformSettings.findUnique({
      where: { id: "default" },
      select: { sellerEmailNotificationsEnabled: true },
    });
    if (settings?.sellerEmailNotificationsEnabled !== false) {
      await processCrmEmailPayload({
        type: "seller-lifecycle",
        to: data.alsoSendEmail.to,
        subject: data.alsoSendEmail.subject,
        title: data.title,
        recipientName: data.alsoSendEmail.recipientName,
        message: data.message,
        idempotencyKey: `crm:notif-email:${data.sellerId}:${data.type}:${Date.now()}`,
      });
    }
  }
}

export async function processCrmEmailJob(job: Job<CrmEmailJobPayload>) {
  await processCrmEmailPayload(job.data);
}

export async function processCrmNotificationJob(
  job: Job<CrmNotificationJobPayload>
) {
  await processCrmNotificationPayload(job.data);
}

/**
 * Enqueues email via BullMQ when Redis is available; executes inline fallback when offline
 * so local development and tests never drop critical notifications.
 */
export async function dispatchCrmEmail(
  payload: CrmEmailJobPayload
): Promise<void> {
  if (!getServerEnv().IS_TEST) {
    const redis = await getReadyRedis();
    if (redis) {
      try {
        await getEmailQueue().add(payload.type, payload);
        return;
      } catch (err) {
        log.warn(
          { err: err instanceof Error ? err.message : err, type: payload.type },
          "BullMQ enqueue failed; falling back to inline email dispatch"
        );
      }
    }
  }
  await processCrmEmailPayload(payload).catch((err) => {
    log.error(
      { err: err instanceof Error ? err.message : err, type: payload.type },
      "Inline email dispatch failed"
    );
  });
}

export async function dispatchSellerNotification(
  payload: CrmNotificationJobPayload
): Promise<void> {
  if (!getServerEnv().IS_TEST) {
    const redis = await getReadyRedis();
    if (redis) {
      try {
        await getNotificationQueue().add(payload.type, payload);
        return;
      } catch (err) {
        log.warn(
          { err: err instanceof Error ? err.message : err, type: payload.type },
          "BullMQ notification enqueue failed; writing notification inline"
        );
      }
    }
  }
  await processCrmNotificationPayload(payload).catch((err) => {
    log.error(
      { err: err instanceof Error ? err.message : err, type: payload.type },
      "Inline notification dispatch failed"
    );
  });
}
