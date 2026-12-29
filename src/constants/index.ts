export const ROLES = {
  CUSTOMER: "CUSTOMER",
  SELLER: "SELLER",
  ADMIN: "ADMIN",
} as const;

export type UserRole = (typeof ROLES)[keyof typeof ROLES];

export const SELLER_APPLICATION_STATUS = {
  PENDING: "PENDING",
  UNDER_REVIEW: "UNDER_REVIEW",
  APPROVED: "APPROVED",
  REJECTED: "REJECTED",
} as const;

export const SELLER_ACCOUNT_STATUS = {
  PENDING: "PENDING",
  ACTIVE: "ACTIVE",
  SUSPENDED: "SUSPENDED",
  BANNED: "BANNED",
} as const;

export const PRODUCT_STATUS = {
  DRAFT: "DRAFT",
  PENDING_REVIEW: "PENDING_REVIEW",
  APPROVED: "APPROVED",
  REJECTED: "REJECTED",
  PUBLISHED: "PUBLISHED",
  ACTIVE: "ACTIVE",
  ARCHIVED: "ARCHIVED",
} as const;

export const SELLER_ORDER_STATUS = {
  PENDING: "PENDING",
  ACCEPTED: "ACCEPTED",
  PROCESSING: "PROCESSING",
  READY_TO_SHIP: "READY_TO_SHIP",
  SHIPPED: "SHIPPED",
  DELIVERED: "DELIVERED",
  CANCELLATION_REQUESTED: "CANCELLATION_REQUESTED",
  CANCELLED: "CANCELLED",
} as const;

export const SELLER_ORDER_TRANSITIONS: Record<string, readonly string[]> = {
  PENDING: ["ACCEPTED", "PROCESSING", "CANCELLATION_REQUESTED", "CANCELLED"],
  ACCEPTED: ["PROCESSING", "READY_TO_SHIP", "CANCELLATION_REQUESTED", "CANCELLED"],
  PROCESSING: ["READY_TO_SHIP", "SHIPPED", "CANCELLATION_REQUESTED", "CANCELLED"],
  READY_TO_SHIP: ["SHIPPED", "CANCELLATION_REQUESTED", "CANCELLED"],
  SHIPPED: ["DELIVERED"],
  DELIVERED: [],
  CANCELLATION_REQUESTED: ["CANCELLED", "PROCESSING"],
  CANCELLED: [],
};

export const RETURN_STATUS = {
  REQUESTED: "REQUESTED",
  UNDER_REVIEW: "UNDER_REVIEW",
  APPROVED: "APPROVED",
  REJECTED: "REJECTED",
  PICKUP_SCHEDULED: "PICKUP_SCHEDULED",
  RECEIVED: "RECEIVED",
  COMPLETED: "COMPLETED",
} as const;

export const REFUND_REQUEST_STATUS = {
  REQUESTED: "REQUESTED",
  UNDER_REVIEW: "UNDER_REVIEW",
  APPROVED: "APPROVED",
  PROCESSING: "PROCESSING",
  COMPLETED: "COMPLETED",
  FAILED: "FAILED",
  REJECTED: "REJECTED",
} as const;

export const CACHE_KEYS = {
  PRODUCTS_LIST_PREFIX: "catalog:products:list:",
  PRODUCT_DETAIL_PREFIX: "catalog:product:detail:",
  FEATURED_PRODUCTS: "catalog:products:featured",
  CATEGORIES_TREE: "catalog:categories:tree",
  BRANDS_LIST: "catalog:brands:list",
  SELLER_DASHBOARD_PREFIX: "crm:seller:dashboard:",
  ADMIN_DASHBOARD: "crm:admin:dashboard",
  PLATFORM_SETTINGS: "crm:platform:settings",
} as const;

export const QUEUE_NAMES = {
  CRM_EMAIL: "crm-email-queue",
  CRM_NOTIFICATION: "crm-notification-queue",
} as const;

export const ALLOWED_IMAGE_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
] as const;

export const ALLOWED_DOCUMENT_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
] as const;

export const MAX_UPLOAD_SIZE_BYTES = 5 * 1024 * 1024; // 5MB
export const DEFAULT_PAGE_SIZE = 20;
