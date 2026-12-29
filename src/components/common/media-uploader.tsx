"use client";

import { useRef, useState } from "react";
import { Loader2, UploadCloud } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export interface UploadedAsset {
  url: string;
  optimizedUrl: string;
  publicId: string;
  key?: string;
  fileName: string;
  mimeType: string;
  fileSize: number;
}

export function MediaUploader({
  purpose,
  accept,
  label = "Upload file",
  onUploaded,
  allowManualUrlFallback = false,
}: {
  purpose:
    | "product"
    | "store-logo"
    | "store-banner"
    | "verification-document";
  accept: string;
  label?: string;
  onUploaded: (asset: UploadedAsset) => void;
  allowManualUrlFallback?: boolean;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [manualUrl, setManualUrl] = useState("");

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("purpose", purpose);

      const res = await fetch("/api/uploads", {
        method: "POST",
        body: formData,
        credentials: "include",
      });

      const json = (await res.json()) as {
        success: boolean;
        error?: string;
        data?: UploadedAsset;
      };

      if (!res.ok || !json.success || !json.data) {
        throw new Error(json.error ?? "Upload failed");
      }

      onUploaded(json.data);
      toast.success("Uploaded to Amazon S3");
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Upload failed. Check Amazon S3 configuration."
      );
    } finally {
      setUploading(false);
      if (inputRef.current) {
        inputRef.current.value = "";
      }
    }
  }

  function handleAddManualUrl() {
    const trimmed = manualUrl.trim();
    if (!trimmed) return;
    try {
      const parsed = new URL(trimmed);
      if (!["http:", "https:"].includes(parsed.protocol)) {
        throw new Error("Invalid URL protocol");
      }
      onUploaded({
        url: trimmed,
        optimizedUrl: trimmed,
        publicId: `external/${Date.now()}`,
        fileName: parsed.pathname.split("/").pop() || "document",
        mimeType: "application/octet-stream",
        fileSize: 1024,
      });
      setManualUrl("");
    } catch {
      toast.error("Please enter a valid HTTPS URL");
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <input
          ref={inputRef}
          type="file"
          accept={accept}
          onChange={handleFileChange}
          className="hidden"
        />
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={uploading}
          onClick={() => inputRef.current?.click()}
        >
          {uploading ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <UploadCloud className="size-4" />
          )}
          {uploading ? "Uploading..." : label}
        </Button>
      </div>

      {allowManualUrlFallback ? (
        <div className="flex items-center gap-2">
          <Input
            value={manualUrl}
            onChange={(e) => setManualUrl(e.target.value)}
            placeholder="Or paste verified HTTPS image/document URL..."
            className="h-8 text-xs"
          />
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={handleAddManualUrl}
          >
            Add URL
          </Button>
        </div>
      ) : null}
    </div>
  );
}
