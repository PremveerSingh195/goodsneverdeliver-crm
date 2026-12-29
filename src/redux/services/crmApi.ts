import { createApi, fetchBaseQuery } from "@reduxjs/toolkit/query/react";

interface ApiEnvelope<T> {
  success: boolean;
  message: string;
  data: T;
  error?: string;
}

export const crmApi = createApi({
  reducerPath: "crmApi",
  baseQuery: fetchBaseQuery({
    baseUrl: "/api",
    credentials: "include",
    prepareHeaders: (headers) => {
      headers.set("Accept", "application/json");
      return headers;
    },
  }),
  tagTypes: [
    "SellerDashboard",
    "SellerNotifications",
    "SellerProducts",
    "SellerInventory",
    "SellerOrders",
    "SellerSales",
    "SellerReturns",
    "SellerRefunds",
    "SellerEarnings",
    "AdminDashboard",
    "AdminApplications",
    "AdminSellers",
    "AdminProducts",
    "AdminReturns",
    "AdminRefunds",
  ],
  endpoints: (builder) => ({
    getSellerNotifications: builder.query<
      {
        notifications: Array<{
          id: string;
          type: string;
          title: string;
          message: string;
          linkUrl: string | null;
          isRead: boolean;
          createdAt: string;
        }>;
        total: number;
        unreadCount: number;
      },
      { unreadOnly?: boolean; page?: number; limit?: number } | void
    >({
      query: (params) => ({
        url: "/seller/notifications",
        params: params ?? { limit: 15 },
      }),
      transformResponse: (res: ApiEnvelope<never>) => res.data,
      providesTags: ["SellerNotifications"],
    }),

    markSellerNotificationRead: builder.mutation<
      unknown,
      { notificationId?: string; markAll?: boolean }
    >({
      query: (body) => ({
        url: "/seller/notifications",
        method: "PATCH",
        body,
      }),
      invalidatesTags: ["SellerNotifications", "SellerDashboard"],
    }),

    getSellerDashboard: builder.query<
      unknown,
      { range?: string; from?: string; to?: string }
    >({
      query: (params) => ({
        url: "/seller/dashboard",
        params,
      }),
      transformResponse: (res: ApiEnvelope<unknown>) => res.data,
      providesTags: ["SellerDashboard"],
    }),

    adjustSellerInventory: builder.mutation<
      unknown,
      {
        productId: string;
        variantId?: string | null;
        quantityDelta: number;
        type: "RESTOCK" | "ADJUSTMENT";
        reason: string;
      }
    >({
      query: (body) => ({
        url: "/seller/inventory",
        method: "PATCH",
        body,
      }),
      invalidatesTags: ["SellerInventory", "SellerProducts", "SellerDashboard"],
    }),

    bulkSellerProducts: builder.mutation<
      { updatedCount: number },
      {
        productIds: string[];
        action: "SUBMIT_FOR_REVIEW" | "PUBLISH" | "ARCHIVE";
      }
    >({
      query: (body) => ({
        url: "/seller/products/bulk",
        method: "POST",
        body,
      }),
      transformResponse: (res: ApiEnvelope<{ updatedCount: number }>) =>
        res.data,
      invalidatesTags: ["SellerProducts", "SellerDashboard"],
    }),

    reviewAdminApplication: builder.mutation<
      unknown,
      {
        id: string;
        action: "MARK_UNDER_REVIEW" | "APPROVE" | "REJECT";
        internalNotes?: string;
        rejectionReason?: string;
        commissionRateOverride?: number | null;
      }
    >({
      query: ({ id, ...body }) => ({
        url: `/admin/applications/${id}/review`,
        method: "POST",
        body,
      }),
      invalidatesTags: ["AdminApplications", "AdminSellers", "AdminDashboard"],
    }),
  }),
});

export const {
  useGetSellerNotificationsQuery,
  useMarkSellerNotificationReadMutation,
  useGetSellerDashboardQuery,
  useAdjustSellerInventoryMutation,
  useBulkSellerProductsMutation,
  useReviewAdminApplicationMutation,
} = crmApi;
