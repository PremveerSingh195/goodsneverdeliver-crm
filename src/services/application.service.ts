import crypto from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import { ROUTES } from "@/constants/routes";
import {
  AuditActorRole,
  NotificationType,
  SellerAccountStatus,
  SellerApplicationStatus,
  SellerNotificationType,
  UserRole,
  VerificationDocumentStatus,
} from "@/generated/prisma/client";
import { dispatchCrmEmail, dispatchSellerNotification } from "@/jobs/queues";
import { auth } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";
import { slugify } from "@/lib/crypto";
import { getServerEnv, publicEnv } from "@/lib/env";
import {
  BadRequestError,
  ConflictError,
  NotFoundError,
} from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import type {
  AdminListApplicationsQuery,
  AdminReviewApplicationInput,
  SubmitSellerApplicationInput,
} from "@/schemas/application.schema";

function generateCode(prefix: string): string {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const rand = crypto.randomBytes(3).toString("hex").toUpperCase();
  return `${prefix}-${datePart}-${rand}`;
}

export class ApplicationService {
  async submitApplication(
    input: SubmitSellerApplicationInput,
    actorUserId?: string
  ) {
    const settings = await prisma.platformSettings.findUnique({
      where: { id: "default" },
    });

    if (settings?.requireTaxIdForApplication && !input.taxId?.trim()) {
      throw new BadRequestError(
        "Tax identification information is required by platform policy"
      );
    }

    if (settings?.requireVerificationDocs && input.documents.length === 0) {
      throw new BadRequestError(
        "At least one verification document is required to submit a seller application"
      );
    }

    // Resolve linked customer user if authenticated or provided via existingCustomerId / email
    let resolvedUserId: string | null = actorUserId ?? null;
    if (!resolvedUserId && input.existingCustomerId) {
      const byIdOrEmail = await prisma.user.findFirst({
        where: {
          OR: [
            { id: input.existingCustomerId },
            { email: input.existingCustomerId.toLowerCase() },
          ],
        },
        select: { id: true },
      });
      resolvedUserId = byIdOrEmail?.id ?? null;
    }
    if (!resolvedUserId) {
      const byEmail = await prisma.user.findUnique({
        where: { email: input.email.toLowerCase() },
        select: { id: true },
      });
      resolvedUserId = byEmail?.id ?? null;
    }

    if (resolvedUserId) {
      const existingSeller = await prisma.seller.findUnique({
        where: { userId: resolvedUserId },
        select: { id: true, status: true },
      });
      if (existingSeller) {
        throw new ConflictError(
          `A seller account already exists for this user (status: ${existingSeller.status}).`
        );
      }
    }

    const existingActiveApp = await prisma.sellerApplication.findFirst({
      where: {
        status: {
          in: [
            SellerApplicationStatus.PENDING,
            SellerApplicationStatus.UNDER_REVIEW,
            SellerApplicationStatus.APPROVED,
          ],
        },
        OR: [
          { email: { equals: input.email, mode: "insensitive" } },
          ...(resolvedUserId ? [{ userId: resolvedUserId }] : []),
        ],
      },
      select: { id: true, applicationNumber: true, status: true },
    });

    if (existingActiveApp) {
      throw new ConflictError(
        `An active seller application (${existingActiveApp.applicationNumber}) already exists with status ${existingActiveApp.status}.`
      );
    }

    const applicationNumber = generateCode("APP");
    const applicantPassword =
      !resolvedUserId && input.password && input.password.length >= 8
        ? input.password
        : null;
    const precomputedPasswordHash = applicantPassword
      ? await hashPassword(applicantPassword)
      : null;

    const created = await prisma.$transaction(async (tx) => {
      let linkedUserId = resolvedUserId;
      // Create a pending CUSTOMER user with hashed password for new applicants
      // so they can sign in with their chosen password once an admin approves them.
      // Never overwrite an existing user's password from this public endpoint.
      if (!linkedUserId && precomputedPasswordHash) {
        const newUserId = crypto.randomUUID();
        await tx.user.create({
          data: {
            id: newUserId,
            name: input.fullName,
            email: input.email.toLowerCase(),
            emailVerified: false,
            phone: input.phone,
            role: UserRole.CUSTOMER,
            isActive: true,
            accounts: {
              create: {
                id: crypto.randomUUID(),
                accountId: newUserId,
                providerId: "credential",
                password: precomputedPasswordHash,
              },
            },
          },
        });
        linkedUserId = newUserId;
      }

      const app = await tx.sellerApplication.create({
        data: {
          applicationNumber,
          userId: linkedUserId,
          fullName: input.fullName,
          email: input.email.toLowerCase(),
          phone: input.phone,
          existingCustomerId: input.existingCustomerId ?? resolvedUserId ?? null,
          businessName: input.businessName,
          storeName: input.storeName,
          businessType: input.businessType,
          businessDescription: input.businessDescription,
          businessEmail: input.businessEmail.toLowerCase(),
          businessPhone: input.businessPhone,
          businessAddress: input.businessAddress,
          country: input.country,
          state: input.state,
          city: input.city,
          postalCode: input.postalCode,
          businessRegistrationNumber: input.businessRegistrationNumber || null,
          taxId: input.taxId || null,
          additionalInfo: input.additionalInfo || null,
          status: SellerApplicationStatus.PENDING,
          ...(input.documents.length > 0
            ? {
                documents: {
                  create: input.documents.map((doc) => ({
                    documentType: doc.documentType,
                    title: doc.title,
                    fileName: doc.fileName,
                    mimeType: doc.mimeType,
                    fileSize: doc.fileSize,
                    fileUrl: doc.fileUrl,
                    publicId: doc.publicId,
                    status: VerificationDocumentStatus.PENDING,
                  })),
                },
              }
            : {}),
        },
        include: { documents: true },
      });

      await tx.notification.create({
        data: {
          targetRole: UserRole.ADMIN,
          type: NotificationType.SYSTEM,
          title: `New Seller Application ${applicationNumber}`,
          message: `${input.businessName} (${input.storeName}) submitted a seller application.`,
          metadata: {
            applicationId: app.id,
            applicationNumber,
            email: app.email,
          },
        },
      });

      return app;
    });

    await recordAuditLog({
      actorUserId: resolvedUserId,
      actorRole: AuditActorRole.CUSTOMER,
      action: "SELLER_APPLICATION_SUBMITTED",
      entityType: "SellerApplication",
      entityId: created.id,
      metadata: {
        applicationNumber: created.applicationNumber,
        storeName: created.storeName,
      },
    });

    const env = getServerEnv();
    const statusUrl = `${publicEnv.appUrl}${ROUTES.applicationStatus}?applicationNumber=${encodeURIComponent(
      created.applicationNumber
    )}&email=${encodeURIComponent(created.email)}`;
    const reviewUrl = `${publicEnv.appUrl}${ROUTES.adminApplications}?search=${encodeURIComponent(
      created.applicationNumber
    )}`;

    await Promise.allSettled([
      dispatchCrmEmail({
        type: "application-confirmation",
        to: created.email,
        fullName: created.fullName,
        businessName: created.businessName,
        applicationNumber: created.applicationNumber,
        statusUrl,
      }),
      ...(env.PLATFORM_ADMIN_EMAIL
        ? [
            dispatchCrmEmail({
              type: "admin-new-application",
              to: env.PLATFORM_ADMIN_EMAIL,
              applicationId: created.id,
              applicationNumber: created.applicationNumber,
              businessName: created.businessName,
              storeName: created.storeName,
              applicantEmail: created.email,
              reviewUrl,
            }),
          ]
        : []),
    ]);

    return created;
  }

  async lookupApplicationStatus(applicationNumber: string, email: string) {
    const app = await prisma.sellerApplication.findFirst({
      where: {
        applicationNumber: applicationNumber.trim(),
        email: { equals: email.trim(), mode: "insensitive" },
      },
      select: {
        id: true,
        applicationNumber: true,
        fullName: true,
        businessName: true,
        storeName: true,
        status: true,
        rejectionReason: true,
        reviewedAt: true,
        createdAt: true,
        updatedAt: true,
      },
    });
    if (!app) {
      throw new NotFoundError(
        "No matching seller application found for that reference number and email"
      );
    }
    return app;
  }

  async listApplicationsForUser(userId: string, email: string) {
    return prisma.sellerApplication.findMany({
      where: {
        OR: [{ userId }, { email: { equals: email, mode: "insensitive" } }],
      },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        applicationNumber: true,
        businessName: true,
        storeName: true,
        status: true,
        rejectionReason: true,
        reviewedAt: true,
        createdAt: true,
      },
    });
  }

  async adminListApplications(query: AdminListApplicationsQuery) {
    const skip = (query.page - 1) * query.limit;
    const where = {
      ...(query.status ? { status: query.status } : {}),
      ...(query.search
        ? {
            OR: [
              {
                applicationNumber: {
                  contains: query.search,
                  mode: "insensitive" as const,
                },
              },
              {
                fullName: {
                  contains: query.search,
                  mode: "insensitive" as const,
                },
              },
              {
                email: {
                  contains: query.search,
                  mode: "insensitive" as const,
                },
              },
              {
                businessName: {
                  contains: query.search,
                  mode: "insensitive" as const,
                },
              },
              {
                storeName: {
                  contains: query.search,
                  mode: "insensitive" as const,
                },
              },
            ],
          }
        : {}),
    };

    const [applications, total] = await Promise.all([
      prisma.sellerApplication.findMany({
        where,
        include: {
          documents: true,
          user: {
            select: { id: true, name: true, email: true, role: true },
          },
          seller: { select: { id: true, sellerCode: true, status: true } },
        },
        orderBy: { createdAt: "desc" },
        skip,
        take: query.limit,
      }),
      prisma.sellerApplication.count({ where }),
    ]);

    return {
      applications,
      total,
      page: query.page,
      limit: query.limit,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    };
  }

  async adminGetApplication(id: string) {
    const app = await prisma.sellerApplication.findUnique({
      where: { id },
      include: {
        documents: true,
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            role: true,
            isActive: true,
            createdAt: true,
          },
        },
        reviewedBy: { select: { id: true, name: true, email: true } },
        seller: {
          include: {
            store: true,
            profile: true,
          },
        },
      },
    });
    if (!app) {
      throw new NotFoundError("Seller application not found");
    }
    return app;
  }

  async adminReviewApplication(
    applicationId: string,
    adminUserId: string,
    input: AdminReviewApplicationInput
  ) {
    const result = await prisma.$transaction(async (tx) => {
      const locked = await tx.$queryRaw<
        Array<{ id: string; status: SellerApplicationStatus }>
      >`
        SELECT id, status FROM "seller_applications" WHERE id = ${applicationId} FOR UPDATE
      `;
      const row = locked[0];
      if (!row) {
        throw new NotFoundError("Seller application not found");
      }

      const app = await tx.sellerApplication.findUniqueOrThrow({
        where: { id: applicationId },
        include: { documents: true },
      });

      if (input.action === "MARK_UNDER_REVIEW") {
        if (
          app.status === SellerApplicationStatus.APPROVED ||
          app.status === SellerApplicationStatus.REJECTED
        ) {
          throw new ConflictError(
            `Application already finalized with status ${app.status}`
          );
        }
        const updated = await tx.sellerApplication.update({
          where: { id: applicationId },
          data: {
            status: SellerApplicationStatus.UNDER_REVIEW,
            internalNotes: input.internalNotes ?? app.internalNotes,
            reviewedByUserId: adminUserId,
          },
        });
        return { kind: "UNDER_REVIEW" as const, application: updated };
      }

      if (input.action === "REJECT") {
        if (!input.rejectionReason || input.rejectionReason.trim().length < 5) {
          throw new BadRequestError(
            "A rejection reason (at least 5 characters) is required"
          );
        }
        if (app.status === SellerApplicationStatus.APPROVED) {
          throw new ConflictError("Approved application cannot be rejected");
        }

        const updated = await tx.sellerApplication.update({
          where: { id: applicationId },
          data: {
            status: SellerApplicationStatus.REJECTED,
            rejectionReason: input.rejectionReason.trim(),
            internalNotes: input.internalNotes ?? app.internalNotes,
            reviewedByUserId: adminUserId,
            reviewedAt: new Date(),
          },
        });

        await tx.sellerVerificationDocument.updateMany({
          where: { applicationId },
          data: {
            status: VerificationDocumentStatus.REJECTED,
            reviewedByUserId: adminUserId,
            reviewedAt: new Date(),
            reviewNote: input.rejectionReason.trim(),
          },
        });

        return { kind: "REJECTED" as const, application: updated };
      }

      // APPROVE flow
      if (app.status === SellerApplicationStatus.APPROVED) {
        throw new ConflictError("Application has already been approved");
      }

      let targetUser = app.userId
        ? await tx.user.findUnique({ where: { id: app.userId } })
        : null;
      if (!targetUser) {
        targetUser = await tx.user.findUnique({
          where: { email: app.email.toLowerCase() },
        });
      }

      if (!targetUser) {
        targetUser = await tx.user.create({
          data: {
            id: crypto.randomUUID(),
            name: app.fullName,
            email: app.email.toLowerCase(),
            emailVerified: true,
            phone: app.phone,
            role: UserRole.SELLER,
            isActive: true,
          },
        });
      } else {
        if (targetUser.role === UserRole.ADMIN) {
          throw new ConflictError(
            "Platform administrator accounts cannot be converted into seller accounts"
          );
        }
        const existingSeller = await tx.seller.findUnique({
          where: { userId: targetUser.id },
        });
        if (existingSeller) {
          throw new ConflictError(
            `User ${targetUser.email} already owns seller account ${existingSeller.sellerCode}`
          );
        }
        targetUser = await tx.user.update({
          where: { id: targetUser.id },
          data: {
            role: UserRole.SELLER,
            emailVerified: true,
            phone: targetUser.phone ?? app.phone,
          },
        });
      }

      const hasCredentialAccount = Boolean(
        await tx.account.findFirst({
          where: { userId: targetUser.id, providerId: "credential" },
          select: { id: true },
        })
      );

      const baseSlug = slugify(app.storeName) || `store-${Date.now()}`;
      const existingSlug = await tx.sellerStore.findUnique({
        where: { storeSlug: baseSlug },
        select: { id: true },
      });
      const finalSlug = existingSlug
        ? `${baseSlug}-${crypto.randomBytes(2).toString("hex")}`
        : baseSlug;

      const sellerCode = generateCode("SLR");

      const seller = await tx.seller.create({
        data: {
          sellerCode,
          userId: targetUser.id,
          applicationId: app.id,
          status: SellerAccountStatus.ACTIVE,
          verificationStatus: VerificationDocumentStatus.VERIFIED,
          commissionRateOverride: input.commissionRateOverride ?? null,
          approvedAt: new Date(),
          profile: {
            create: {
              contactName: app.fullName,
              contactEmail: app.email,
              contactPhone: app.phone,
              businessName: app.businessName,
              businessType: app.businessType,
              businessRegistrationNumber: app.businessRegistrationNumber,
              taxId: app.taxId,
              addressLine1: app.businessAddress,
              city: app.city,
              state: app.state,
              postalCode: app.postalCode,
              country: app.country,
            },
          },
          store: {
            create: {
              storeName: app.storeName,
              storeSlug: finalSlug,
              description: app.businessDescription,
              supportEmail: app.businessEmail,
              supportPhone: app.businessPhone,
              isActive: true,
            },
          },
          statusHistory: {
            create: {
              fromStatus: SellerAccountStatus.PENDING,
              toStatus: SellerAccountStatus.ACTIVE,
              reason: "Seller application approved by platform administrator",
              changedByUserId: adminUserId,
            },
          },
        },
        include: { store: true, profile: true },
      });

      await tx.sellerVerificationDocument.updateMany({
        where: { applicationId: app.id },
        data: {
          sellerId: seller.id,
          status: VerificationDocumentStatus.VERIFIED,
          reviewedByUserId: adminUserId,
          reviewedAt: new Date(),
        },
      });

      const updatedApp = await tx.sellerApplication.update({
        where: { id: app.id },
        data: {
          userId: targetUser.id,
          status: SellerApplicationStatus.APPROVED,
          internalNotes: input.internalNotes ?? app.internalNotes,
          reviewedByUserId: adminUserId,
          reviewedAt: new Date(),
        },
      });

      return {
        kind: "APPROVED" as const,
        application: updatedApp,
        seller,
        user: targetUser,
        needsPasswordSetup: !hasCredentialAccount,
      };
    });

    await recordAuditLog({
      actorUserId: adminUserId,
      actorRole: AuditActorRole.ADMIN,
      action: `SELLER_APPLICATION_${result.kind}`,
      entityType: "SellerApplication",
      entityId: applicationId,
      metadata:
        result.kind === "APPROVED"
          ? {
              sellerId: result.seller.id,
              sellerCode: result.seller.sellerCode,
              userId: result.user.id,
            }
          : { status: result.application.status },
    });

    if (result.kind === "APPROVED") {
      await Promise.allSettled([
        dispatchSellerNotification({
          sellerId: result.seller.id,
          type: SellerNotificationType.APPLICATION_APPROVED,
          title: "Welcome! Your Seller Account is Active",
          message: `Your seller account (${result.seller.sellerCode}) for ${result.seller.store?.storeName ?? result.application.storeName} has been approved.`,
          linkUrl: ROUTES.sellerDashboard,
        }),
        dispatchCrmEmail({
          type: "application-approved",
          to: result.user.email,
          fullName: result.application.fullName,
          storeName:
            result.seller.store?.storeName ?? result.application.storeName,
          sellerCode: result.seller.sellerCode,
          sellerId: result.seller.id,
          dashboardUrl: `${publicEnv.appUrl}${ROUTES.sellerDashboard}`,
        }),
        ...(result.needsPasswordSetup
          ? [
              auth.api
                .requestPasswordReset({
                  body: {
                    email: result.user.email,
                    redirectTo: `${publicEnv.appUrl}${ROUTES.resetPassword}`,
                  },
                })
                .catch(() => undefined),
            ]
          : []),
      ]);
    } else if (result.kind === "REJECTED") {
      await dispatchCrmEmail({
        type: "application-rejected",
        to: result.application.email,
        fullName: result.application.fullName,
        businessName: result.application.businessName,
        applicationId: result.application.id,
        applicationNumber: result.application.applicationNumber,
        reason: result.application.rejectionReason ?? "Requirements not met",
      });
    }

    return result;
  }
}

export const applicationService = new ApplicationService();
