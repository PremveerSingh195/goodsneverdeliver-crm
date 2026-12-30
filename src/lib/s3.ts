import crypto from "node:crypto";
import path from "node:path";
import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getServerEnv } from "./env";
import { ExternalServiceError } from "./errors";

export interface UploadedMediaResult {
  publicId: string;
  key: string;
  url: string;
  optimizedUrl: string;
  contentType?: string;
  format?: string;
  bytes?: number;
}

export interface MediaUploadAdapter {
  uploadBuffer(
    buffer: Buffer,
    options: {
      folder: string;
      contentType?: string;
      fileName?: string;
      objectKey?: string;
    }
  ): Promise<UploadedMediaResult>;
  deleteAsset(objectKey: string): Promise<void>;
}

const MIME_TO_EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/avif": "avif",
  "application/pdf": "pdf",
};

let cachedClient: S3Client | null = null;
let cachedConfigKey = "";

function getS3Client() {
  const env = getServerEnv();
  if (!env.S3_ENABLED) {
    throw new ExternalServiceError(
      "Amazon S3 is not configured. Set AWS_REGION, AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY, and AWS_S3_BUCKET."
    );
  }

  const configKey = `${env.AWS_REGION}:${env.AWS_ACCESS_KEY_ID}:${env.AWS_S3_BUCKET}`;
  if (!cachedClient || cachedConfigKey !== configKey) {
    cachedClient = new S3Client({
      region: env.AWS_REGION!,
      credentials: {
        accessKeyId: env.AWS_ACCESS_KEY_ID!,
        secretAccessKey: env.AWS_SECRET_ACCESS_KEY!,
      },
    });
    cachedConfigKey = configKey;
  }

  return {
    client: cachedClient,
    bucket: env.AWS_S3_BUCKET!,
    region: env.AWS_REGION!,
    publicBaseUrl: env.AWS_S3_PUBLIC_BASE_URL,
  };
}

function normalizePathSegment(segment: string): string {
  return segment.replace(/^\/+|\/+$/g, "").replace(/\/{2,}/g, "/");
}

function resolveExtension(fileName?: string, contentType?: string): string {
  if (contentType && MIME_TO_EXT[contentType]) {
    return MIME_TO_EXT[contentType];
  }
  const rawExt = fileName
    ? path.extname(fileName).replace(/^\./, "").toLowerCase()
    : "";
  if (/^[a-z0-9]{1,8}$/.test(rawExt)) {
    return rawExt;
  }
  return "bin";
}

export function buildS3ObjectKey(options: {
  prefix?: string;
  folder: string;
  fileName?: string;
  contentType?: string;
  objectKey?: string;
}): string {
  if (options.objectKey) {
    return normalizePathSegment(options.objectKey);
  }
  const prefix = normalizePathSegment(options.prefix ?? "");
  const folder = normalizePathSegment(options.folder);
  const fullFolder =
    prefix && !folder.startsWith(`${prefix}/`) && folder !== prefix
      ? `${prefix}/${folder}`
      : folder || prefix || "uploads";

  const ext = resolveExtension(options.fileName, options.contentType);
  const uniqueId = `${Date.now()}-${crypto.randomUUID().slice(0, 12)}`;
  return `${fullFolder}/${uniqueId}.${ext}`;
}

export function buildS3ObjectUrl(
  objectKey: string,
  config?: {
    bucket?: string;
    region?: string;
    publicBaseUrl?: string;
  }
): string {
  const cleanKey = normalizePathSegment(objectKey);
  if (config?.publicBaseUrl) {
    return `${config.publicBaseUrl.replace(/\/+$/, "")}/${cleanKey}`;
  }
  const env = config?.bucket && config?.region ? undefined : getServerEnv();
  const baseUrl = config?.publicBaseUrl ?? env?.AWS_S3_PUBLIC_BASE_URL;
  if (baseUrl) {
    return `${baseUrl.replace(/\/+$/, "")}/${cleanKey}`;
  }
  const bucket = config?.bucket ?? env?.AWS_S3_BUCKET;
  const region = config?.region ?? env?.AWS_REGION;
  if (!bucket || !region) {
    return cleanKey;
  }
  return `https://${bucket}.s3.${region}.amazonaws.com/${cleanKey}`;
}

function resolveDeleteKey(
  keyOrUrl: string,
  publicBaseUrl?: string
): string | null {
  const trimmed = keyOrUrl.trim();
  if (!trimmed || trimmed.startsWith("external/")) {
    return null;
  }
  if (/^https?:\/\//i.test(trimmed)) {
    if (publicBaseUrl && trimmed.startsWith(publicBaseUrl)) {
      return normalizePathSegment(trimmed.slice(publicBaseUrl.length));
    }
    try {
      const parsed = new URL(trimmed);
      return normalizePathSegment(parsed.pathname);
    } catch {
      return null;
    }
  }
  return normalizePathSegment(trimmed);
}

const defaultMediaAdapter: MediaUploadAdapter = {
  async uploadBuffer(buffer, options) {
    const { client, bucket, region, publicBaseUrl } = getS3Client();
    const env = getServerEnv();
    const key = buildS3ObjectKey({
      prefix: env.S3_UPLOAD_PREFIX,
      folder: options.folder,
      fileName: options.fileName,
      contentType: options.contentType,
      objectKey: options.objectKey,
    });
    const contentType = options.contentType ?? "application/octet-stream";

    try {
      await client.send(
        new PutObjectCommand({
          Bucket: bucket,
          Key: key,
          Body: buffer,
          ContentType: contentType,
          CacheControl: "public, max-age=31536000, immutable",
        })
      );
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Unknown S3 upload error";
      throw new ExternalServiceError(`S3 upload failed: ${message}`, err);
    }

    const url = buildS3ObjectUrl(key, { bucket, region, publicBaseUrl });
    const format = resolveExtension(options.fileName, options.contentType);

    return {
      publicId: key,
      key,
      url,
      optimizedUrl: url,
      contentType,
      format,
      bytes: buffer.byteLength,
    };
  },

  async deleteAsset(objectKey) {
    const env = getServerEnv();
    if (!env.S3_ENABLED) return;
    const { client, bucket, publicBaseUrl } = getS3Client();
    const key = resolveDeleteKey(objectKey, publicBaseUrl);
    if (!key) return;

    try {
      await client.send(
        new DeleteObjectCommand({
          Bucket: bucket,
          Key: key,
        })
      );
    } catch (err) {
      throw new ExternalServiceError("Failed to delete asset from S3", err);
    }
  },
};

let activeMediaAdapter: MediaUploadAdapter = defaultMediaAdapter;

export function setMediaUploadAdapter(adapter: MediaUploadAdapter): void {
  activeMediaAdapter = adapter;
}

export function resetMediaUploadAdapter(): void {
  activeMediaAdapter = defaultMediaAdapter;
}

export async function uploadMediaBuffer(
  buffer: Buffer,
  options?: {
    folder?: string;
    contentType?: string;
    fileName?: string;
    objectKey?: string;
  }
): Promise<UploadedMediaResult> {
  const env = getServerEnv();
  return activeMediaAdapter.uploadBuffer(buffer, {
    folder: options?.folder ?? env.S3_UPLOAD_PREFIX,
    contentType: options?.contentType,
    fileName: options?.fileName,
    objectKey: options?.objectKey,
  });
}

export async function deleteStorageAsset(objectKey: string): Promise<void> {
  await activeMediaAdapter.deleteAsset(objectKey);
}

export async function getMediaObject(objectKey: string): Promise<{
  bytes: Uint8Array;
  contentType: string;
}> {
  const { client, bucket, publicBaseUrl } = getS3Client();
  const key = resolveDeleteKey(objectKey, publicBaseUrl);
  if (!key) {
    throw new ExternalServiceError("Invalid S3 object key");
  }
  const response = await client.send(
    new GetObjectCommand({
      Bucket: bucket,
      Key: key,
    })
  );
  if (!response.Body) {
    throw new ExternalServiceError("S3 object returned empty body");
  }
  const bytes = await response.Body.transformToByteArray();
  return {
    bytes,
    contentType: response.ContentType ?? "application/octet-stream",
  };
}
