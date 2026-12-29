import { Resend } from "resend";
import { EmailDeliveryStatus } from "@/generated/prisma/client";
import { getServerEnv } from "./env";
import { ExternalServiceError } from "./errors";
import { createModuleLogger } from "./logger";
import { prisma } from "./prisma";

const log = createModuleLogger("resend");

export interface SendEmailInput {
  to: string;
  template: string;
  subject: string;
  html: string;
  text: string;
  idempotencyKey: string;
}

export interface EmailSenderAdapter {
  send(input: {
    from: string;
    to: string;
    subject: string;
    html: string;
    text: string;
    idempotencyKey: string;
  }): Promise<{ messageId: string }>;
}

let cachedClient: Resend | null = null;

function getResendClient(): Resend {
  const env = getServerEnv();
  if (!cachedClient) {
    cachedClient = new Resend(env.RESEND_API_KEY);
  }
  return cachedClient;
}

const defaultAdapter: EmailSenderAdapter = {
  async send(input) {
    const env = getServerEnv();
    if (!env.RESEND_ENABLED) {
      log.info(
        {
          to: input.to,
          subject: input.subject,
          idempotencyKey: input.idempotencyKey,
        },
        "Resend not configured; email recorded in dry-run log mode"
      );
      return { messageId: `dryrun_${input.idempotencyKey}` };
    }

    const resend = getResendClient();
    const { data, error } = await resend.emails.send(
      {
        from: input.from,
        to: [input.to],
        subject: input.subject,
        html: input.html,
        text: input.text,
      },
      {
        idempotencyKey: input.idempotencyKey.slice(0, 250),
      }
    );

    if (error) {
      throw new ExternalServiceError(
        `Resend API error: ${error.message}`,
        error
      );
    }

    return { messageId: data?.id ?? `resend_${Date.now()}` };
  },
};

let activeAdapter: EmailSenderAdapter = defaultAdapter;

export function setEmailSenderAdapter(adapter: EmailSenderAdapter): void {
  activeAdapter = adapter;
}

export function resetEmailSenderAdapter(): void {
  activeAdapter = defaultAdapter;
}

export async function sendTransactionalEmail(input: SendEmailInput): Promise<{
  skippedDuplicate: boolean;
  messageId?: string;
}> {
  const env = getServerEnv();
  const existing = await prisma.emailLog.findUnique({
    where: { idempotencyKey: input.idempotencyKey },
  });

  if (existing && existing.status === EmailDeliveryStatus.SENT) {
    return {
      skippedDuplicate: true,
      messageId: existing.providerMessageId ?? undefined,
    };
  }

  const emailLog =
    existing ??
    (await prisma.emailLog.create({
      data: {
        recipient: input.to,
        template: input.template,
        subject: input.subject,
        idempotencyKey: input.idempotencyKey,
        status: EmailDeliveryStatus.QUEUED,
      },
    }));

  try {
    const result = await activeAdapter.send({
      from: env.EMAIL_FROM,
      to: input.to,
      subject: input.subject,
      html: input.html,
      text: input.text,
      idempotencyKey: input.idempotencyKey,
    });

    await prisma.emailLog.update({
      where: { id: emailLog.id },
      data: {
        status: EmailDeliveryStatus.SENT,
        providerMessageId: result.messageId,
        sentAt: new Date(),
        attempts: { increment: 1 },
        errorMessage: null,
      },
    });

    return { skippedDuplicate: false, messageId: result.messageId };
  } catch (err) {
    const errorMessage =
      err instanceof Error ? err.message : "Unknown email delivery error";
    await prisma.emailLog.update({
      where: { id: emailLog.id },
      data: {
        status: EmailDeliveryStatus.FAILED,
        errorMessage,
        attempts: { increment: 1 },
      },
    });
    log.error(
      { emailLogId: emailLog.id, to: input.to, errorMessage },
      "Transactional email failed"
    );
    throw err;
  }
}
