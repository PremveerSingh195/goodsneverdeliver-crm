import {
  ALLOWED_DOCUMENT_MIME_TYPES,
  ALLOWED_IMAGE_MIME_TYPES,
  MAX_UPLOAD_SIZE_BYTES,
} from "@/constants";
import { jsonError, jsonSuccess } from "@/lib/api-response";
import { getServerAuthContext } from "@/lib/auth-guards";
import { uploadMediaBuffer } from "@/lib/s3";
import { BadRequestError } from "@/lib/errors";
import { enforceRateLimit, getClientIp } from "@/lib/rate-limit";

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    await enforceRateLimit({
      key: `upload:${ip}`,
      limit: 30,
      windowSeconds: 60,
    });

    const user = await getServerAuthContext(request.headers);
    const formData = await request.formData();
    const file = formData.get("file");
    const purpose = String(formData.get("purpose") ?? "product");

    if (!(file instanceof File)) {
      throw new BadRequestError("No file was provided");
    }

    if (file.size <= 0 || file.size > MAX_UPLOAD_SIZE_BYTES) {
      throw new BadRequestError("File size must be between 1 byte and 5 MB");
    }

    const isDocument = purpose === "verification-document";
    if (!user && !isDocument) {
      throw new BadRequestError(
        "Authentication is required for non-application uploads"
      );
    }

    const allowedTypes: readonly string[] = isDocument
      ? ALLOWED_DOCUMENT_MIME_TYPES
      : ALLOWED_IMAGE_MIME_TYPES;

    if (!allowedTypes.includes(file.type)) {
      throw new BadRequestError(
        `Unsupported file type "${file.type}". Allowed: ${allowedTypes.join(", ")}`
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const folderMap: Record<string, string> = {
      product: "products",
      "store-logo": "stores/logos",
      "store-banner": "stores/banners",
      "verification-document": "verification-documents",
    };

    const uploaded = await uploadMediaBuffer(buffer, {
      folder: folderMap[purpose] ?? "uploads",
      contentType: file.type,
      fileName: file.name,
    });

    return jsonSuccess(
      {
        ...uploaded,
        fileName: file.name,
        mimeType: file.type,
        fileSize: file.size,
      },
      { message: "File uploaded to Amazon S3", status: 201 }
    );
  } catch (err) {
    return jsonError(err, "POST /api/uploads");
  }
}
