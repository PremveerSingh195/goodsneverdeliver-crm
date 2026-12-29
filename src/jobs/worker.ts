import "dotenv/config";
import { Worker } from "bullmq";
import { QUEUE_NAMES } from "@/constants";
import { createModuleLogger } from "@/lib/logger";
import { createBullMQConnectionOptions } from "@/lib/redis";
import {
  type CrmEmailJobPayload,
  type CrmNotificationJobPayload,
  processCrmEmailJob,
  processCrmNotificationJob,
} from "./queues";

const log = createModuleLogger("crm-worker");

async function main() {
  const connection = createBullMQConnectionOptions();

  const emailWorker = new Worker<CrmEmailJobPayload>(
    QUEUE_NAMES.CRM_EMAIL,
    processCrmEmailJob,
    { connection, concurrency: 5 }
  );

  const notificationWorker = new Worker<CrmNotificationJobPayload>(
    QUEUE_NAMES.CRM_NOTIFICATION,
    processCrmNotificationJob,
    { connection, concurrency: 5 }
  );

  emailWorker.on("failed", (job, err) => {
    log.error(
      { jobId: job?.id, type: job?.data?.type, err: err.message },
      "CRM email job failed"
    );
  });

  notificationWorker.on("failed", (job, err) => {
    log.error(
      { jobId: job?.id, type: job?.data?.type, err: err.message },
      "CRM notification job failed"
    );
  });

  log.info("CRM BullMQ workers started");

  const shutdown = async () => {
    await Promise.allSettled([
      emailWorker.close(),
      notificationWorker.close(),
    ]);
    process.exit(0);
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

main().catch((err) => {
  log.fatal({ err }, "Failed to start CRM worker");
  process.exit(1);
});
