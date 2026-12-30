"use client";

import { useState } from "react";
import Link from "next/link";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";
import { CheckCircle2, FileText, Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { ROUTES } from "@/constants/routes";
import {
  submitSellerApplicationSchema,
  type SubmitSellerApplicationInput,
} from "@/schemas/application.schema";
import {
  MediaUploader,
  type UploadedAsset,
} from "@/components/common/media-uploader";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input, Label, Textarea } from "@/components/ui/input";
import { SelectNative } from "@/components/ui/primitives";

export function SellerApplicationForm({
  defaultUser,
  requireTaxId,
  requireDocs,
}: {
  defaultUser?: {
    id: string;
    name: string;
    email: string;
    phone: string | null;
  } | null;
  requireTaxId: boolean;
  requireDocs: boolean;
}) {
  const [docType, setDocType] = useState<
    "GOVERNMENT_ID" | "BUSINESS_REGISTRATION" | "TAX_CERTIFICATE" | "BANK_PROOF" | "OTHER"
  >("BUSINESS_REGISTRATION");
  const [docTitle, setDocTitle] = useState("");
  const [submittedRef, setSubmittedRef] = useState<{
    applicationNumber: string;
    email: string;
  } | null>(null);

  const form = useForm<SubmitSellerApplicationInput>({
    resolver: zodResolver(submitSellerApplicationSchema) as never,
    defaultValues: {
      fullName: defaultUser?.name ?? "",
      email: defaultUser?.email ?? "",
      phone: defaultUser?.phone ?? "",
      password: "",
      confirmPassword: "",
      existingCustomerId: defaultUser?.id ?? "",
      businessName: "",
      storeName: "",
      businessType: "Proprietorship",
      businessDescription: "",
      businessEmail: defaultUser?.email ?? "",
      businessPhone: defaultUser?.phone ?? "",
      businessAddress: "",
      country: "India",
      state: "",
      city: "",
      postalCode: "",
      businessRegistrationNumber: "",
      taxId: "",
      additionalInfo: "",
      documents: [],
    },
  });

  const documents = useWatch({ control: form.control, name: "documents" });

  function handleAddDocument(asset: UploadedAsset) {
    const title =
      docTitle.trim() || `${docType.replace(/_/g, " ")} - ${asset.fileName}`;
    form.setValue("documents", [
      ...documents,
      {
        documentType: docType,
        title,
        fileName: asset.fileName,
        mimeType: asset.mimeType,
        fileSize: asset.fileSize,
        fileUrl: asset.url,
        publicId: asset.publicId,
      },
    ]);
    setDocTitle("");
  }

  function handleRemoveDocument(idx: number) {
    form.setValue(
      "documents",
      documents.filter((_, i) => i !== idx)
    );
  }

  async function onSubmit(values: SubmitSellerApplicationInput) {
    if (!defaultUser) {
      const pw = values.password ?? "";
      if (pw.length < 8) {
        form.setError("password", {
          type: "manual",
          message: "Please create a password (at least 8 characters) to sign in later",
        });
        toast.error("Please set an account password (minimum 8 characters).");
        return;
      }
      if (pw !== (values.confirmPassword ?? "")) {
        form.setError("confirmPassword", {
          type: "manual",
          message: "Passwords do not match",
        });
        toast.error("Passwords do not match.");
        return;
      }
    }

    try {
      const res = await fetch("/api/seller/applications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(values),
      });

      const json = (await res.json()) as {
        success: boolean;
        error?: string;
        data?: { applicationNumber: string; email: string };
      };

      if (!res.ok || !json.success || !json.data) {
        toast.error(json.error ?? "Failed to submit seller application");
        return;
      }

      setSubmittedRef(json.data);
      toast.success("Application submitted for administrator review!");
    } catch {
      toast.error("Network error while submitting application");
    }
  }

  if (submittedRef) {
    return (
      <Card className="border-emerald-200 bg-emerald-50/40">
        <CardContent className="p-8 space-y-4">
          <div className="flex items-center gap-3">
            <CheckCircle2 className="size-8 text-emerald-600" />
            <div>
              <h2 className="text-lg font-semibold">
                Seller Application Received
              </h2>
              <p className="text-sm text-muted-foreground">
                Status: <strong>PENDING</strong> — awaiting manual platform review.
              </p>
            </div>
          </div>

          <div className="rounded-lg border border-border bg-card p-4 text-sm space-y-1">
            <p>
              Reference Number:{" "}
              <strong className="font-mono">
                {submittedRef.applicationNumber}
              </strong>
            </p>
            <p>
              Confirmation Email: <strong>{submittedRef.email}</strong>
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <Button asChild>
              <Link
                href={`${ROUTES.applicationStatus}?applicationNumber=${encodeURIComponent(
                  submittedRef.applicationNumber
                )}&email=${encodeURIComponent(submittedRef.email)}`}
              >
                Track Application Status
              </Link>
            </Button>
            <Button variant="outline" asChild>
              <Link href={ROUTES.home}>Return Home</Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  const errors = form.formState.errors;

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>1. Personal Information</CardTitle>
          <CardDescription>
            Primary contact details for account verification and notifications.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="fullName">Full Name *</Label>
            <Input id="fullName" {...form.register("fullName")} />
            {errors.fullName ? (
              <p className="text-xs text-destructive">{errors.fullName.message}</p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="email">Email Address *</Label>
            <Input id="email" type="email" {...form.register("email")} />
            {errors.email ? (
              <p className="text-xs text-destructive">{errors.email.message}</p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="phone">Phone Number *</Label>
            <Input id="phone" placeholder="+91 98XXXXXXXX" {...form.register("phone")} />
            {errors.phone ? (
              <p className="text-xs text-destructive">{errors.phone.message}</p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="existingCustomerId">
              Existing Customer Account ID (if available)
            </Label>
            <Input
              id="existingCustomerId"
              placeholder="Optional customer ID or account email"
              {...form.register("existingCustomerId")}
            />
          </div>

          {!defaultUser ? (
            <>
              <div className="space-y-1.5">
                <Label htmlFor="seller-password">Account Password *</Label>
                <Input
                  id="seller-password"
                  type="password"
                  autoComplete="new-password"
                  placeholder="Minimum 8 characters"
                  {...form.register("password")}
                />
                {errors.password ? (
                  <p className="text-xs text-destructive">
                    {errors.password.message}
                  </p>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    Used with your email to sign in once approved.
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="seller-confirm-password">
                  Confirm Password *
                </Label>
                <Input
                  id="seller-confirm-password"
                  type="password"
                  autoComplete="new-password"
                  placeholder="Re-enter password"
                  {...form.register("confirmPassword")}
                />
                {errors.confirmPassword ? (
                  <p className="text-xs text-destructive">
                    {errors.confirmPassword.message}
                  </p>
                ) : null}
              </div>
            </>
          ) : (
            <p className="sm:col-span-2 text-xs text-muted-foreground">
              Signed in as <strong>{defaultUser.email}</strong>. Once approved,
              you will continue signing in with your existing account password.
            </p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>2. Business & Store Information</CardTitle>
          <CardDescription>
            Legal business profile and storefront identity shown on the marketplace.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="businessName">Legal Business Name *</Label>
            <Input id="businessName" {...form.register("businessName")} />
            {errors.businessName ? (
              <p className="text-xs text-destructive">
                {errors.businessName.message}
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="storeName">Public Store Name *</Label>
            <Input id="storeName" {...form.register("storeName")} />
            {errors.storeName ? (
              <p className="text-xs text-destructive">{errors.storeName.message}</p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="businessType">Business Type *</Label>
            <SelectNative id="businessType" {...form.register("businessType")}>
              <option value="Proprietorship">Sole Proprietorship</option>
              <option value="Partnership">Partnership / LLP</option>
              <option value="Private Limited">Private Limited / Corp</option>
              <option value="Individual Creator">Individual Brand / Studio</option>
            </SelectNative>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="businessEmail">Business Support Email *</Label>
            <Input
              id="businessEmail"
              type="email"
              {...form.register("businessEmail")}
            />
            {errors.businessEmail ? (
              <p className="text-xs text-destructive">
                {errors.businessEmail.message}
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="businessPhone">Business Phone *</Label>
            <Input id="businessPhone" {...form.register("businessPhone")} />
            {errors.businessPhone ? (
              <p className="text-xs text-destructive">
                {errors.businessPhone.message}
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="businessAddress">Street Address *</Label>
            <Input id="businessAddress" {...form.register("businessAddress")} />
            {errors.businessAddress ? (
              <p className="text-xs text-destructive">
                {errors.businessAddress.message}
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="city">City *</Label>
            <Input id="city" {...form.register("city")} />
            {errors.city ? (
              <p className="text-xs text-destructive">{errors.city.message}</p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="state">State / Province *</Label>
            <Input id="state" {...form.register("state")} />
            {errors.state ? (
              <p className="text-xs text-destructive">{errors.state.message}</p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="postalCode">Postal Code *</Label>
            <Input id="postalCode" {...form.register("postalCode")} />
            {errors.postalCode ? (
              <p className="text-xs text-destructive">{errors.postalCode.message}</p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="country">Country *</Label>
            <Input id="country" {...form.register("country")} />
            {errors.country ? (
              <p className="text-xs text-destructive">{errors.country.message}</p>
            ) : null}
          </div>

          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="businessDescription">Business Description *</Label>
            <Textarea
              id="businessDescription"
              rows={3}
              placeholder="Describe the products you plan to sell, fulfillment capacity, and brand background..."
              {...form.register("businessDescription")}
            />
            {errors.businessDescription ? (
              <p className="text-xs text-destructive">
                {errors.businessDescription.message}
              </p>
            ) : null}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>3. Verification Information & Documents</CardTitle>
          <CardDescription>
            Provide registration/tax identifiers and verification files for manual compliance review.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="businessRegistrationNumber">
                Business Registration Number (optional)
              </Label>
              <Input
                id="businessRegistrationNumber"
                placeholder="CIN / UDYAM / LLC Reg #"
                {...form.register("businessRegistrationNumber")}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="taxId">
                Tax Identification Number {requireTaxId ? "*" : "(optional)"}
              </Label>
              <Input
                id="taxId"
                placeholder="GSTIN / PAN / EIN"
                {...form.register("taxId")}
              />
            </div>
          </div>

          <div className="rounded-lg border border-border bg-muted/30 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Verification Documents {requireDocs ? "(At least 1 required)" : "(Optional)"}
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>Document Type</Label>
                <SelectNative
                  value={docType}
                  onChange={(e) => setDocType(e.target.value as typeof docType)}
                >
                  <option value="GOVERNMENT_ID">Government ID</option>
                  <option value="BUSINESS_REGISTRATION">
                    Business Registration
                  </option>
                  <option value="TAX_CERTIFICATE">Tax Certificate</option>
                  <option value="BANK_PROOF">Bank Account Proof</option>
                  <option value="OTHER">Other Supporting Document</option>
                </SelectNative>
              </div>
              <div className="space-y-1">
                <Label>Document Label</Label>
                <Input
                  value={docTitle}
                  onChange={(e) => setDocTitle(e.target.value)}
                  placeholder="e.g., GST Certificate 2026"
                />
              </div>
            </div>

            <MediaUploader
              purpose="verification-document"
              accept="image/*,application/pdf"
              label="Upload Verification File"
              onUploaded={handleAddDocument}
              allowManualUrlFallback
            />

            {documents.length > 0 ? (
              <div className="space-y-2 pt-2">
                {documents.map((doc, idx) => (
                  <div
                    key={`${doc.publicId}-${idx}`}
                    className="flex items-center justify-between rounded-md border border-border bg-card px-3 py-2 text-xs"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <FileText className="size-4 text-muted-foreground shrink-0" />
                      <div className="min-w-0">
                        <p className="font-medium truncate">{doc.title}</p>
                        <p className="text-muted-foreground truncate">
                          {doc.documentType} · {doc.fileName}
                        </p>
                      </div>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => handleRemoveDocument(idx)}
                    >
                      <Trash2 className="size-3.5 text-destructive" />
                    </Button>
                  </div>
                ))}
              </div>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="additionalInfo">Additional Notes (optional)</Label>
            <Textarea
              id="additionalInfo"
              rows={2}
              placeholder="Catalog size, existing marketplace links, or special fulfillment notes..."
              {...form.register("additionalInfo")}
            />
          </div>
        </CardContent>
      </Card>

      <div className="flex items-center justify-end gap-3">
        <Button type="button" variant="outline" asChild>
          <Link href={ROUTES.applicationStatus}>Check Existing Application</Link>
        </Button>
        <Button type="submit" disabled={form.formState.isSubmitting}>
          {form.formState.isSubmitting ? (
            <>
              <Loader2 className="size-4 animate-spin" />
              Submitting...
            </>
          ) : (
            "Submit Seller Application"
          )}
        </Button>
      </div>
    </form>
  );
}
