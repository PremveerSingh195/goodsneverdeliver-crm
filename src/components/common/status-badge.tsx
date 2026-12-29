import { Badge } from "@/components/ui/badge";

const STATUS_STYLE_MAP: Record<
  string,
  {
    label: string;
    variant:
      | "default"
      | "secondary"
      | "outline"
      | "success"
      | "warning"
      | "danger"
      | "info"
      | "muted";
  }
> = {
  // Application & Seller Account
  PENDING: { label: "Pending", variant: "warning" },
  UNDER_REVIEW: { label: "Under Review", variant: "info" },
  APPROVED: { label: "Approved", variant: "success" },
  REJECTED: { label: "Rejected", variant: "danger" },
  ACTIVE: { label: "Active", variant: "success" },
  SUSPENDED: { label: "Suspended", variant: "warning" },
  BANNED: { label: "Banned", variant: "danger" },
  VERIFIED: { label: "Verified", variant: "success" },

  // Product
  DRAFT: { label: "Draft", variant: "muted" },
  PENDING_REVIEW: { label: "Pending Review", variant: "warning" },
  PUBLISHED: { label: "Published", variant: "success" },
  ARCHIVED: { label: "Archived", variant: "muted" },

  // Orders & Fulfillment
  ACCEPTED: { label: "Accepted", variant: "info" },
  PROCESSING: { label: "Processing", variant: "info" },
  READY_TO_SHIP: { label: "Ready to Ship", variant: "info" },
  SHIPPED: { label: "Shipped", variant: "info" },
  DELIVERED: { label: "Delivered", variant: "success" },
  CANCELLATION_REQUESTED: { label: "Cancel Requested", variant: "warning" },
  CANCELLED: { label: "Cancelled", variant: "danger" },

  // Payments & Settlements
  SUCCESS: { label: "Paid", variant: "success" },
  FAILED: { label: "Failed", variant: "danger" },
  REFUNDED: { label: "Refunded", variant: "muted" },
  PARTIALLY_REFUNDED: { label: "Partial Refund", variant: "warning" },
  AVAILABLE: { label: "Available", variant: "success" },
  PAID: { label: "Paid", variant: "success" },
  REVERSED: { label: "Reversed", variant: "danger" },

  // Returns & Refunds
  REQUESTED: { label: "Requested", variant: "warning" },
  PICKUP_SCHEDULED: { label: "Pickup Scheduled", variant: "info" },
  RECEIVED: { label: "Received", variant: "info" },
  COMPLETED: { label: "Completed", variant: "success" },
  PROCESSED: { label: "Processed", variant: "success" },

  // Inventory
  IN_STOCK: { label: "In Stock", variant: "success" },
  LOW_STOCK: { label: "Low Stock", variant: "warning" },
  OUT_OF_STOCK: { label: "Out of Stock", variant: "danger" },
};

export function StatusBadge({ status }: { status: string }) {
  const mapped = STATUS_STYLE_MAP[status] ?? {
    label: status.replace(/_/g, " "),
    variant: "outline" as const,
  };
  return <Badge variant={mapped.variant}>{mapped.label}</Badge>;
}
