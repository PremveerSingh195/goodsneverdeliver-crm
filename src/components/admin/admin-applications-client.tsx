"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ExternalLink, FileText, Search } from "lucide-react";
import { toast } from "sonner";
import { formatDateTime } from "@/lib/utils";
import { StatusBadge } from "@/components/common/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input, Label, Textarea } from "@/components/ui/input";
import { SelectNative } from "@/components/ui/primitives";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export interface ApplicationRowItem {
  id: string;
  applicationNumber: string;
  fullName: string;
  email: string;
  phone: string;
  existingCustomerId: string | null;
  businessName: string;
  storeName: string;
  businessType: string;
  businessDescription: string;
  businessEmail: string;
  businessPhone: string;
  businessAddress: string;
  country: string;
  state: string;
  city: string;
  postalCode: string;
  businessRegistrationNumber: string | null;
  taxId: string | null;
  additionalInfo: string | null;
  status: string;
  internalNotes: string | null;
  rejectionReason: string | null;
  createdAt: string | Date;
  documents: Array<{
    id: string;
    documentType: string;
    title: string;
    fileName: string;
    fileUrl: string;
    status: string;
  }>;
}

export function AdminApplicationsClient({
  initialApplications,
  initialStatus = "",
  initialSearch = "",
}: {
  initialApplications: ApplicationRowItem[];
  initialStatus?: string;
  initialSearch?: string;
}) {
  const router = useRouter();
  const [applications, setApplications] = useState(initialApplications);
  const [statusFilter, setStatusFilter] = useState(initialStatus);
  const [search, setSearch] = useState(initialSearch);
  const [selected, setSelected] = useState<ApplicationRowItem | null>(null);
  const [internalNotes, setInternalNotes] = useState("");
  const [rejectionReason, setRejectionReason] = useState("");
  const [commissionOverride, setCommissionOverride] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function refreshList(nextStatus = statusFilter, nextSearch = search) {
    const params = new URLSearchParams();
    if (nextStatus) params.set("status", nextStatus);
    if (nextSearch.trim()) params.set("search", nextSearch.trim());
    const res = await fetch(`/api/admin/applications?${params.toString()}`, {
      credentials: "include",
    });
    const json = (await res.json()) as {
      success: boolean;
      data?: { applications: ApplicationRowItem[] };
    };
    if (res.ok && json.success && json.data) {
      setApplications(json.data.applications);
    }
  }

  function openApplication(app: ApplicationRowItem) {
    setSelected(app);
    setInternalNotes(app.internalNotes ?? "");
    setRejectionReason(app.rejectionReason ?? "");
    setCommissionOverride("");
  }

  async function handleReview(
    action: "MARK_UNDER_REVIEW" | "APPROVE" | "REJECT"
  ) {
    if (!selected) return;
    if (action === "REJECT" && rejectionReason.trim().length < 5) {
      toast.error("Please provide a rejection reason (min 5 characters)");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(`/api/admin/applications/${selected.id}/review`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          action,
          internalNotes: internalNotes.trim() || undefined,
          rejectionReason:
            action === "REJECT" ? rejectionReason.trim() : undefined,
          commissionRateOverride:
            action === "APPROVE" && commissionOverride.trim()
              ? Number(commissionOverride)
              : null,
        }),
      });
      const json = (await res.json()) as {
        success: boolean;
        error?: string;
        message?: string;
      };
      if (!res.ok || !json.success) {
        toast.error(json.error ?? "Review action failed");
        return;
      }

      toast.success(json.message ?? "Application updated");
      setSelected(null);
      await refreshList();
      router.refresh();
    } catch {
      toast.error("Network error while processing review");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="p-4 flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="size-4 text-muted-foreground absolute left-3 top-2.5" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by ref #, applicant name, email, store..."
              className="pl-9"
              onKeyDown={(e) => {
                if (e.key === "Enter") void refreshList(statusFilter, search);
              }}
            />
          </div>

          <SelectNative
            value={statusFilter}
            onChange={(e) => {
              const next = e.target.value;
              setStatusFilter(next);
              void refreshList(next, search);
            }}
            className="w-48"
          >
            <option value="">All Statuses</option>
            <option value="PENDING">Pending</option>
            <option value="UNDER_REVIEW">Under Review</option>
            <option value="APPROVED">Approved</option>
            <option value="REJECTED">Rejected</option>
          </SelectNative>

          <Button
            variant="secondary"
            onClick={() => void refreshList(statusFilter, search)}
          >
            Apply Filters
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Reference</TableHead>
                <TableHead>Applicant</TableHead>
                <TableHead>Business & Store</TableHead>
                <TableHead>Docs</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Submitted</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {applications.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={7}
                    className="py-10 text-center text-muted-foreground"
                  >
                    No matching seller applications found.
                  </TableCell>
                </TableRow>
              ) : (
                applications.map((app) => (
                  <TableRow key={app.id}>
                    <TableCell className="font-mono text-xs">
                      {app.applicationNumber}
                    </TableCell>
                    <TableCell>
                      <p className="font-medium">{app.fullName}</p>
                      <p className="text-xs text-muted-foreground">{app.email}</p>
                    </TableCell>
                    <TableCell>
                      <p className="font-medium">{app.storeName}</p>
                      <p className="text-xs text-muted-foreground">
                        {app.businessName} · {app.city}, {app.country}
                      </p>
                    </TableCell>
                    <TableCell className="text-xs">
                      {app.documents.length} file(s)
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={app.status} />
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {formatDateTime(app.createdAt)}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => openApplication(app)}
                      >
                        Review
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog
        open={Boolean(selected)}
        onOpenChange={(open) => !open && setSelected(null)}
      >
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          {selected ? (
            <>
              <DialogHeader>
                <div className="flex items-center gap-2">
                  <DialogTitle>{selected.storeName}</DialogTitle>
                  <StatusBadge status={selected.status} />
                </div>
                <DialogDescription>
                  Ref {selected.applicationNumber} · Submitted{" "}
                  {formatDateTime(selected.createdAt)}
                </DialogDescription>
              </DialogHeader>

              <div className="mt-4 space-y-4 text-sm">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 rounded-lg border border-border bg-muted/20 p-3.5 text-xs">
                  <div>
                    <p className="text-muted-foreground">Applicant</p>
                    <p className="font-medium">{selected.fullName}</p>
                    <p>{selected.email}</p>
                    <p>{selected.phone}</p>
                    {selected.existingCustomerId ? (
                      <p className="text-muted-foreground mt-1">
                        Customer Ref: {selected.existingCustomerId}
                      </p>
                    ) : null}
                  </div>
                  <div>
                    <p className="text-muted-foreground">Business</p>
                    <p className="font-medium">
                      {selected.businessName} ({selected.businessType})
                    </p>
                    <p>
                      {selected.businessAddress}, {selected.city},{" "}
                      {selected.state} {selected.postalCode}, {selected.country}
                    </p>
                    <p>
                      Reg #: {selected.businessRegistrationNumber ?? "—"} · Tax
                      ID: {selected.taxId ?? "—"}
                    </p>
                  </div>
                </div>

                <div className="space-y-1 text-xs">
                  <p className="font-semibold text-muted-foreground uppercase">
                    Business Description
                  </p>
                  <p className="rounded-md border border-border p-3 bg-card">
                    {selected.businessDescription}
                  </p>
                </div>

                <div className="space-y-2 text-xs">
                  <p className="font-semibold text-muted-foreground uppercase">
                    Verification Documents ({selected.documents.length})
                  </p>
                  {selected.documents.length === 0 ? (
                    <p className="text-muted-foreground">
                      No documents uploaded.
                    </p>
                  ) : (
                    <div className="space-y-1.5">
                      {selected.documents.map((doc) => (
                        <div
                          key={doc.id}
                          className="flex items-center justify-between rounded-md border border-border p-2.5"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <FileText className="size-4 text-muted-foreground shrink-0" />
                            <div className="min-w-0">
                              <p className="font-medium truncate">
                                {doc.title}
                              </p>
                              <p className="text-muted-foreground">
                                {doc.documentType} · {doc.fileName}
                              </p>
                            </div>
                          </div>
                          <a
                            href={`/api/documents/${encodeURIComponent(doc.id)}/file`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
                          >
                            View <ExternalLink className="size-3" />
                          </a>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="admin-notes">Internal Admin Notes</Label>
                  <Textarea
                    id="admin-notes"
                    rows={2}
                    value={internalNotes}
                    onChange={(e) => setInternalNotes(e.target.value)}
                    placeholder="Verification checklist notes (internal only)..."
                  />
                </div>

                {selected.status !== "APPROVED" &&
                selected.status !== "REJECTED" ? (
                  <>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div className="space-y-1.5">
                        <Label htmlFor="comm-override">
                          Custom Commission % (optional)
                        </Label>
                        <Input
                          id="comm-override"
                          type="number"
                          step="0.5"
                          min="0"
                          max="50"
                          value={commissionOverride}
                          onChange={(e) => setCommissionOverride(e.target.value)}
                          placeholder="Leave blank for platform default"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="rej-reason">
                          Rejection Reason (required if rejecting)
                        </Label>
                        <Input
                          id="rej-reason"
                          value={rejectionReason}
                          onChange={(e) => setRejectionReason(e.target.value)}
                          placeholder="Incomplete tax/business verification..."
                        />
                      </div>
                    </div>
                  </>
                ) : null}
              </div>

              <DialogFooter className="gap-2 pt-2">
                {selected.status !== "APPROVED" &&
                selected.status !== "REJECTED" ? (
                  <>
                    {selected.status === "PENDING" ? (
                      <Button
                        type="button"
                        variant="outline"
                        disabled={submitting}
                        onClick={() => void handleReview("MARK_UNDER_REVIEW")}
                      >
                        Mark Under Review
                      </Button>
                    ) : null}
                    <Button
                      type="button"
                      variant="destructive"
                      disabled={submitting}
                      onClick={() => void handleReview("REJECT")}
                    >
                      Reject Application
                    </Button>
                    <Button
                      type="button"
                      disabled={submitting}
                      onClick={() => void handleReview("APPROVE")}
                    >
                      Approve & Activate Seller
                    </Button>
                  </>
                ) : (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setSelected(null)}
                  >
                    Close
                  </Button>
                )}
              </DialogFooter>
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
