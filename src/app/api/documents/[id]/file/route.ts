import { NextResponse } from "next/server";
import { ROLES } from "@/constants";
import { jsonError } from "@/lib/api-response";
import { requireApiUser } from "@/lib/auth-guards";
import { ForbiddenError, NotFoundError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { getMediaObject } from "@/lib/s3";

function safeFilename(name: string): string {
  return name.replace(/["\\\r\n]/g, "_").slice(0, 180) || "document";
}

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireApiUser(request);
    const { id } = await context.params;

    const doc = await prisma.sellerVerificationDocument.findUnique({
      where: { id },
      include: {
        seller: { select: { userId: true } },
        application: { select: { userId: true, email: true } },
      },
    });

    if (!doc) {
      throw new NotFoundError("Verification document not found");
    }

    const isAdmin = user.role === ROLES.ADMIN;
    const isOwner =
      doc.seller?.userId === user.id ||
      doc.application?.userId === user.id ||
      (doc.application?.email &&
        doc.application.email.toLowerCase() === user.email.toLowerCase());

    if (!isAdmin && !isOwner) {
      throw new ForbiddenError("You do not have access to this document");
    }

    if (doc.publicId.startsWith("external/")) {
      const parsed = new URL(doc.fileUrl);
      if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
        throw new ForbiddenError("Unsupported external document URL");
      }
      return NextResponse.redirect(parsed.toString(), 302);
    }

    const { bytes, contentType } = await getMediaObject(doc.publicId);
    const body = Buffer.from(bytes);

    return new NextResponse(body, {
      status: 200,
      headers: {
        "Content-Type": doc.mimeType || contentType,
        "Content-Disposition": `inline; filename="${safeFilename(doc.fileName)}"`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (err) {
    return jsonError(err, "GET /api/documents/[id]/file");
  }
}
