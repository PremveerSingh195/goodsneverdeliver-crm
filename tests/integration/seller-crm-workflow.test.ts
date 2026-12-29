import crypto from "node:crypto";
import { afterAll, afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  GET as adminDashboardGet,
} from "@/app/api/admin/dashboard/route";
import { POST as adminApplicationReviewPost } from "@/app/api/admin/applications/[id]/review/route";
import { POST as adminSellerSuspendPost } from "@/app/api/admin/sellers/[id]/suspend/route";
import { POST as adminSellerBanPost } from "@/app/api/admin/sellers/[id]/ban/route";
import { POST as adminSellerReactivatePost } from "@/app/api/admin/sellers/[id]/reactivate/route";
import { PATCH as adminModerateProductPatch } from "@/app/api/admin/products/[id]/route";
import { POST as adminProcessRefundPost } from "@/app/api/admin/refunds/[id]/route";
import { POST as submitApplicationPost } from "@/app/api/seller/applications/route";
import { GET as sellerProductsGet, POST as sellerProductsPost } from "@/app/api/seller/products/route";
import { PATCH as sellerProductPatch } from "@/app/api/seller/products/[id]/route";
import { PATCH as sellerInventoryPatch } from "@/app/api/seller/inventory/route";
import { GET as sellerOrderDetailGet, PATCH as sellerOrderDetailPatch } from "@/app/api/seller/orders/[id]/route";
import { POST as sellerRefundRespondPost } from "@/app/api/seller/refunds/[id]/route";
import { PATCH as sellerPayoutSettingsPatch } from "@/app/api/seller/payout-settings/route";
import { GET as sellerProfileGet } from "@/app/api/seller/profile/route";
import { GET as sellerDashboardGet } from "@/app/api/seller/dashboard/route";
import { GET as authProvidersGet } from "@/app/api/auth/providers/route";
import { POST as authHandlerPost } from "@/app/api/auth/[...all]/route";
import { POST as uploadPost } from "@/app/api/uploads/route";
import { NextRequest } from "next/server";
import { GET as sellerEarningsGet } from "@/app/api/seller/earnings/route";
import { PaymentStatus, RefundStatus } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { resetRazorpayBridge, setRazorpayBridge } from "@/lib/razorpay";
import { resetEmailSenderAdapter, setEmailSenderAdapter } from "@/lib/resend";
import {
  buildS3ObjectKey,
  buildS3ObjectUrl,
  resetMediaUploadAdapter,
  setMediaUploadAdapter,
} from "@/lib/s3";
import { adminService } from "@/services/admin.service";
import { applicationService } from "@/services/application.service";
import { returnRefundService } from "@/services/return-refund.service";
import { resetDatabase, signInAsTestUser } from "../helpers/db";

describe("Multi-Vendor Seller CRM Integration & Security Suite", () => {
  beforeEach(async () => {
    await resetDatabase();
    resetRazorpayBridge();
    setEmailSenderAdapter({
      async send(input) {
        return { messageId: `test_email_${input.idempotencyKey}` };
      },
    });
  });

  afterEach(() => {
    resetRazorpayBridge();
    resetEmailSenderAdapter();
    resetMediaUploadAdapter();
  });

  afterAll(async () => {
    await resetDatabase();
  });

  it("enforces manual seller approval, blocks unapproved access, prevents duplicates, and handles suspend/ban/reactivate", async () => {
    const admin = await signInAsTestUser({
      email: "admin@crm.dev",
      password: "Password@123",
      name: "Platform Admin",
      role: "ADMIN",
    });

    const applicant = await signInAsTestUser({
      email: "applicant@crm.dev",
      password: "Password@123",
      name: "Priya Nair",
      role: "CUSTOMER",
    });

    // Customer cannot access Admin or Seller APIs before approval
    const preAdminRes = await adminDashboardGet(
      applicant.makeRequest("/api/admin/dashboard")
    );
    expect(preAdminRes.status).toBe(403);

    const preSellerRes = await sellerProductsGet(
      applicant.makeRequest("/api/seller/products")
    );
    expect(preSellerRes.status).toBe(403);

    // Submit application
    const appPayload = {
      fullName: "Priya Nair",
      email: "applicant@crm.dev",
      phone: "+919876543210",
      businessName: "Nair Studio Pvt Ltd",
      storeName: "Nair Craft Studio",
      businessType: "Private Limited",
      businessDescription:
        "Handcrafted minimalist workspace and desk accessories built in Bengaluru.",
      businessEmail: "ops@nairstudio.dev",
      businessPhone: "+919876543211",
      businessAddress: "45 Indiranagar 100ft Rd",
      country: "India",
      state: "Karnataka",
      city: "Bengaluru",
      postalCode: "560038",
      taxId: "29ABCDE1234F1Z5",
      documents: [],
    };

    const submitRes = await submitApplicationPost(
      applicant.makeRequest("/api/seller/applications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(appPayload),
      })
    );
    expect(submitRes.status).toBe(201);
    const submitJson = await submitRes.json();
    const appId = submitJson.data.id as string;
    expect(submitJson.data.status).toBe("PENDING");

    // Duplicate application must be rejected
    const dupRes = await submitApplicationPost(
      applicant.makeRequest("/api/seller/applications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(appPayload),
      })
    );
    expect(dupRes.status).toBe(409);

    // Still cannot access Seller CRM while PENDING
    const stillBlocked = await sellerProductsGet(
      applicant.makeRequest("/api/seller/products")
    );
    expect(stillBlocked.status).toBe(403);

    // Admin approves application
    const approveRes = await adminApplicationReviewPost(
      admin.makeRequest(`/api/admin/applications/${appId}/review`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "APPROVE",
          internalNotes: "Verified GST and address.",
          commissionRateOverride: 8,
        }),
      }),
      { params: Promise.resolve({ id: appId }) }
    );
    expect(approveRes.status).toBe(200);
    const approveJson = await approveRes.json();
    const sellerId = approveJson.data.seller.id as string;

    // Now approved seller can access Seller APIs immediately (session checks live DB!)
    const allowedSellerRes = await sellerProductsGet(
      applicant.makeRequest("/api/seller/products")
    );
    expect(allowedSellerRes.status).toBe(200);

    // Admin suspends seller -> immediately blocks seller access
    const suspendRes = await adminSellerSuspendPost(
      admin.makeRequest(`/api/admin/sellers/${sellerId}/suspend`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: "Compliance audit required" }),
      }),
      { params: Promise.resolve({ id: sellerId }) }
    );
    expect(suspendRes.status).toBe(200);

    const suspendedAccess = await sellerProductsGet(
      applicant.makeRequest("/api/seller/products")
    );
    expect(suspendedAccess.status).toBe(403);

    // Admin reactivates -> restores access
    const reactivateRes = await adminSellerReactivatePost(
      admin.makeRequest(`/api/admin/sellers/${sellerId}/reactivate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: "Audit passed" }),
      }),
      { params: Promise.resolve({ id: sellerId }) }
    );
    expect(reactivateRes.status).toBe(200);

    const restoredAccess = await sellerProductsGet(
      applicant.makeRequest("/api/seller/products")
    );
    expect(restoredAccess.status).toBe(200);

    // Admin bans seller -> permanent revocation
    const banRes = await adminSellerBanPost(
      admin.makeRequest(`/api/admin/sellers/${sellerId}/ban`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: "Repeated counterfeit complaints" }),
      }),
      { params: Promise.resolve({ id: sellerId }) }
    );
    expect(banRes.status).toBe(200);

    const bannedAccess = await sellerProductsGet(
      applicant.makeRequest("/api/seller/products")
    );
    expect(bannedAccess.status).toBe(403);
  });

  it("enforces product moderation, seller isolation across products/orders, real Razorpay refund verification, and earnings math", async () => {
    const admin = await signInAsTestUser({
      email: "admin2@crm.dev",
      password: "Password@123",
      role: "ADMIN",
    });
    const sellerAUser = await signInAsTestUser({
      email: "sellera@crm.dev",
      password: "Password@123",
      name: "Seller Alpha",
      role: "CUSTOMER",
    });
    const sellerBUser = await signInAsTestUser({
      email: "sellerb@crm.dev",
      password: "Password@123",
      name: "Seller Beta",
      role: "CUSTOMER",
    });
    const customer = await signInAsTestUser({
      email: "buyer@crm.dev",
      password: "Password@123",
      name: "Buyer One",
      role: "CUSTOMER",
    });

    const appA = await applicationService.submitApplication(
      {
        fullName: "Seller Alpha",
        email: "sellera@crm.dev",
        phone: "+919000000001",
        businessName: "Alpha Goods",
        storeName: "Alpha Store",
        businessType: "Proprietorship",
        businessDescription: "Alpha electronics and peripherals storefront.",
        businessEmail: "alpha@crm.dev",
        businessPhone: "+919000000001",
        businessAddress: "12 MG Road",
        country: "India",
        state: "Karnataka",
        city: "Bengaluru",
        postalCode: "560001",
        documents: [],
      },
      sellerAUser.user.id
    );
    const appB = await applicationService.submitApplication(
      {
        fullName: "Seller Beta",
        email: "sellerb@crm.dev",
        phone: "+919000000002",
        businessName: "Beta Goods",
        storeName: "Beta Store",
        businessType: "Proprietorship",
        businessDescription: "Beta artisan homeware and accessories storefront.",
        businessEmail: "beta@crm.dev",
        businessPhone: "+919000000002",
        businessAddress: "88 Linking Rd",
        country: "India",
        state: "Maharashtra",
        city: "Mumbai",
        postalCode: "400050",
        documents: [],
      },
      sellerBUser.user.id
    );

    const resA = await applicationService.adminReviewApplication(
      appA.id,
      admin.user.id,
      { action: "APPROVE" }
    );
    const resB = await applicationService.adminReviewApplication(
      appB.id,
      admin.user.id,
      { action: "APPROVE" }
    );
    if (resA.kind !== "APPROVED" || resB.kind !== "APPROVED") {
      throw new Error("Expected sellers to be approved");
    }
    const sellerAId = resA.seller.id;
    const sellerBId = resB.seller.id;

    const category = await prisma.category.create({
      data: { name: "Electronics", slug: "electronics" },
    });

    // Seller A creates a product submitted for review
    const createProdRes = await sellerProductsPost(
      sellerAUser.makeRequest("/api/seller/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: "Alpha Studio Microphone",
          description: "Broadcast quality USB-C condenser microphone for desks.",
          sku: "ALPHA-MIC-01",
          categoryId: category.id,
          price: 4000,
          costPrice: 1800,
          stockQuantity: 10,
          lowStockThreshold: 3,
          submissionAction: "SUBMIT_FOR_REVIEW",
        }),
      })
    );
    expect(createProdRes.status).toBe(201);
    const prodA = (await createProdRes.json()).data;
    expect(prodA.status).toBe("PENDING_REVIEW");

    // Seller A cannot publish before admin approves
    const earlyPublish = await sellerProductPatch(
      sellerAUser.makeRequest(`/api/seller/products/${prodA.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ submissionAction: "PUBLISH" }),
      }),
      { params: Promise.resolve({ id: prodA.id }) }
    );
    expect(earlyPublish.status).toBe(403);

    // Seller B cannot edit or adjust stock on Seller A's product
    const crossEdit = await sellerProductPatch(
      sellerBUser.makeRequest(`/api/seller/products/${prodA.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ price: 1 }),
      }),
      { params: Promise.resolve({ id: prodA.id }) }
    );
    expect(crossEdit.status).toBe(404);

    const crossStock = await sellerInventoryPatch(
      sellerBUser.makeRequest("/api/seller/inventory", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId: prodA.id,
          quantityDelta: 5,
          type: "RESTOCK",
          reason: "Unauthorized test",
        }),
      })
    );
    expect(crossStock.status).toBe(403);

    // Admin product list must serialize all Prisma Decimal fields (including averageRating)
    // as plain JS numbers so Server Components can pass them to Client Components.
    const listedAdminProducts = await adminService.listAllProducts({
      page: 1,
      limit: 20,
    });
    expect(listedAdminProducts.products.length).toBeGreaterThan(0);
    for (const prod of listedAdminProducts.products) {
      expect(typeof prod.price).toBe("number");
      expect(typeof prod.averageRating).toBe("number");
      expect(
        prod.compareAtPrice === null || typeof prod.compareAtPrice === "number"
      ).toBe(true);
      expect(
        prod.costPrice === null || typeof prod.costPrice === "number"
      ).toBe(true);
    }

    // Admin approves -> Seller A publishes
    const modRes = await adminModerateProductPatch(
      admin.makeRequest(`/api/admin/products/${prodA.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "APPROVE" }),
      }),
      { params: Promise.resolve({ id: prodA.id }) }
    );
    expect(modRes.status).toBe(200);

    const pubRes = await sellerProductPatch(
      sellerAUser.makeRequest(`/api/seller/products/${prodA.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ submissionAction: "PUBLISH" }),
      }),
      { params: Promise.resolve({ id: prodA.id }) }
    );
    expect(pubRes.status).toBe(200);
    expect((await pubRes.json()).data.status).toBe("PUBLISHED");

    // Seller A adjusts stock down by 8 (leaving 2 <= threshold 3 -> creates LOW_STOCK notification)
    const invRes = await sellerInventoryPatch(
      sellerAUser.makeRequest("/api/seller/inventory", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId: prodA.id,
          quantityDelta: -8,
          type: "ADJUSTMENT",
          reason: "Stock audit",
        }),
      })
    );
    expect(invRes.status).toBe(200);

    const lowNotif = await prisma.sellerNotification.findFirst({
      where: { sellerId: sellerAId, type: "LOW_STOCK" },
    });
    expect(lowNotif).not.toBeNull();

    // Seed a multi-vendor Order containing Seller A's product & Seller B's product
    const prodB = await prisma.product.create({
      data: {
        sellerId: sellerBId,
        name: "Beta Ceramic Mug",
        slug: "beta-ceramic-mug",
        description: "Stoneware espresso mug.",
        sku: "BETA-MUG-01",
        price: 1000,
        stockQuantity: 20,
        categoryId: category.id,
        status: "PUBLISHED",
      },
    });

    const order = await prisma.order.create({
      data: {
        orderNumber: "ORD-20261218-MULTI1",
        userId: customer.user.id,
        status: "CONFIRMED",
        paymentStatus: PaymentStatus.SUCCESS,
        shippingMethodName: "Standard",
        subtotalAmount: 5000,
        totalAmount: 5000,
        currency: "INR",
      },
    });

    const sellerOrderA = await prisma.sellerOrder.create({
      data: {
        sellerOrderNumber: "ORD-20261218-MULTI1-S1",
        orderId: order.id,
        sellerId: sellerAId,
        status: "PENDING",
        subtotalAmount: 4000,
        commissionAmount: 400,
        netAmount: 3600,
        currency: "INR",
      },
    });

    const sellerOrderB = await prisma.sellerOrder.create({
      data: {
        sellerOrderNumber: "ORD-20261218-MULTI1-S2",
        orderId: order.id,
        sellerId: sellerBId,
        status: "PENDING",
        subtotalAmount: 1000,
        commissionAmount: 100,
        netAmount: 900,
        currency: "INR",
      },
    });

    await prisma.orderItem.createMany({
      data: [
        {
          orderId: order.id,
          productId: prodA.id,
          sellerId: sellerAId,
          sellerOrderId: sellerOrderA.id,
          productName: prodA.name,
          sku: prodA.sku,
          unitPrice: 4000,
          quantity: 1,
          totalPrice: 4000,
          commissionRate: 10,
          commissionAmount: 400,
          sellerNetAmount: 3600,
        },
        {
          orderId: order.id,
          productId: prodB.id,
          sellerId: sellerBId,
          sellerOrderId: sellerOrderB.id,
          productName: prodB.name,
          sku: prodB.sku,
          unitPrice: 1000,
          quantity: 1,
          totalPrice: 1000,
          commissionRate: 10,
          commissionAmount: 100,
          sellerNetAmount: 900,
        },
      ],
    });

    await prisma.sellerTransaction.create({
      data: {
        sellerId: sellerAId,
        orderId: order.id,
        sellerOrderId: sellerOrderA.id,
        type: "SALE",
        status: "PENDING",
        grossAmount: 4000,
        commissionAmount: 400,
        refundDeduction: 0,
        netAmount: 3600,
        currency: "INR",
      },
    });

    // Seller A gets ONLY Seller A's portion, and CANNOT view Seller B's sub-order
    const detailARes = await sellerOrderDetailGet(
      sellerAUser.makeRequest(`/api/seller/orders/${sellerOrderA.id}`),
      { params: Promise.resolve({ id: sellerOrderA.id }) }
    );
    expect(detailARes.status).toBe(200);
    const detailA = (await detailARes.json()).data;
    expect(detailA.items).toHaveLength(1);
    expect(detailA.items[0].productId).toBe(prodA.id);
    expect(detailA.subtotalAmount).toBe(4000);

    const crossOrderRes = await sellerOrderDetailGet(
      sellerAUser.makeRequest(`/api/seller/orders/${sellerOrderB.id}`),
      { params: Promise.resolve({ id: sellerOrderB.id }) }
    );
    expect(crossOrderRes.status).toBe(404);

    // Seller A progresses order -> ACCEPTED -> PROCESSING -> READY_TO_SHIP -> SHIPPED -> DELIVERED
    await sellerOrderDetailPatch(
      sellerAUser.makeRequest(`/api/seller/orders/${sellerOrderA.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "ACCEPTED" }),
      }),
      { params: Promise.resolve({ id: sellerOrderA.id }) }
    );

    const invalidJump = await sellerOrderDetailPatch(
      sellerAUser.makeRequest(`/api/seller/orders/${sellerOrderA.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "SHIPPED" }),
      }),
      { params: Promise.resolve({ id: sellerOrderA.id }) }
    );
    expect(invalidJump.status).toBe(409);

    await sellerOrderDetailPatch(
      sellerAUser.makeRequest(`/api/seller/orders/${sellerOrderA.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "PROCESSING" }),
      }),
      { params: Promise.resolve({ id: sellerOrderA.id }) }
    );

    await sellerOrderDetailPatch(
      sellerAUser.makeRequest(`/api/seller/orders/${sellerOrderA.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "READY_TO_SHIP" }),
      }),
      { params: Promise.resolve({ id: sellerOrderA.id }) }
    );

    const missingTracking = await sellerOrderDetailPatch(
      sellerAUser.makeRequest(`/api/seller/orders/${sellerOrderA.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "SHIPPED" }),
      }),
      { params: Promise.resolve({ id: sellerOrderA.id }) }
    );
    expect(missingTracking.status).toBe(400);

    const shippedRes = await sellerOrderDetailPatch(
      sellerAUser.makeRequest(`/api/seller/orders/${sellerOrderA.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: "SHIPPED",
          carrier: "BlueDart",
          trackingNumber: "BD12345678",
        }),
      }),
      { params: Promise.resolve({ id: sellerOrderA.id }) }
    );
    expect(shippedRes.status).toBe(200);

    await sellerOrderDetailPatch(
      sellerAUser.makeRequest(`/api/seller/orders/${sellerOrderA.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "DELIVERED" }),
      }),
      { params: Promise.resolve({ id: sellerOrderA.id }) }
    );

    // Return & Razorpay Refund verification
    const payment = await prisma.payment.create({
      data: {
        orderId: order.id,
        status: PaymentStatus.SUCCESS,
        amount: 5000,
        currency: "INR",
        razorpayOrderId: "order_rp_test_1",
        razorpayPaymentId: "pay_rp_test_1",
        paidAt: new Date(),
      },
    });

    const retReq = await prisma.returnRequest.create({
      data: {
        returnNumber: "RET-20261218-001",
        orderId: order.id,
        sellerOrderId: sellerOrderA.id,
        productId: prodA.id,
        sellerId: sellerAId,
        customerId: customer.user.id,
        quantity: 1,
        reason: "Audio hum detected",
        status: "REQUESTED",
      },
    });

    // Admin override test
    const overridden = await returnRefundService.adminOverrideReturn(
      admin.user.id,
      retReq.id,
      {
        status: "APPROVED",
        overrideNote: "Approved under warranty protection",
      }
    );
    expect(overridden.isAdminOverride).toBe(true);
    expect(overridden.status).toBe("APPROVED");

    const refundReq = await prisma.refundRequest.create({
      data: {
        refundNumber: "RF-20261218-001",
        orderId: order.id,
        sellerId: sellerAId,
        returnRequestId: retReq.id,
        paymentId: payment.id,
        requestedByUserId: customer.user.id,
        amount: 1000,
        currency: "INR",
        reason: "Partial goodwill refund",
        status: "REQUESTED",
      },
    });

    // Test real Razorpay bridge contract
    setRazorpayBridge({
      async createRefund(params) {
        const ref = await prisma.refund.create({
          data: {
            paymentId: params.paymentId,
            orderId: order.id,
            razorpayRefundId: `rfnd_${crypto.randomBytes(6).toString("hex")}`,
            idempotencyKey: params.idempotencyKey,
            amount: params.amountMajor,
            currency: "INR",
            reason: params.reason,
            status: RefundStatus.PROCESSED,
            processedAt: new Date(),
          },
        });
        return {
          refundRecordId: ref.id,
          razorpayRefundId: ref.razorpayRefundId,
          status: RefundStatus.PROCESSED,
          viaBackend: false,
        };
      },
      async fetchRefundStatus(razorpayRefundId) {
        return {
          id: razorpayRefundId,
          status: "processed",
          amount: 100000,
          currency: "INR",
        };
      },
    });

    const procRefundRes = await adminProcessRefundPost(
      admin.makeRequest(`/api/admin/refunds/${refundReq.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "APPROVE_AND_REFUND",
          adminNote: "Verified partial refund",
        }),
      }),
      { params: Promise.resolve({ id: refundReq.id }) }
    );
    expect(procRefundRes.status).toBe(200);
    const procRefundJson = await procRefundRes.json();
    expect(procRefundJson.data.status).toBe("COMPLETED");

    // Check seller earnings: gross 4000, commission 400, refund deduction 1000, net 2600
    const earningsRes = await sellerEarningsGet(
      sellerAUser.makeRequest("/api/seller/earnings")
    );
    expect(earningsRes.status).toBe(200);
    const earnings = (await earningsRes.json()).data.summary;
    expect(earnings.totalGrossSales).toBe(4000);
    expect(earnings.platformCommission).toBe(400);
    expect(earnings.refundDeductions).toBe(1000);
    expect(earnings.netEarnings).toBe(2600);
    expect(earnings.availableBalance).toBe(2600);
  });

  it("masks encrypted bank payout details, restricts seller refund responses, computes dashboard analytics, and enforces CSRF origin checks", async () => {
    const admin = await signInAsTestUser({
      email: "admin3@crm.dev",
      password: "Password@123",
      role: "ADMIN",
    });
    const sellerUser = await signInAsTestUser({
      email: "seller3@crm.dev",
      password: "Password@123",
      name: "Seller Gamma",
      role: "CUSTOMER",
    });
    const buyer = await signInAsTestUser({
      email: "buyer3@crm.dev",
      password: "Password@123",
      name: "Buyer Three",
      role: "CUSTOMER",
    });

    const app = await applicationService.submitApplication(
      {
        fullName: "Seller Gamma",
        email: "seller3@crm.dev",
        phone: "+919000000003",
        businessName: "Gamma Labs",
        storeName: "Gamma Store",
        businessType: "Proprietorship",
        businessDescription: "Gamma studio monitors and audio gear.",
        businessEmail: "gamma@crm.dev",
        businessPhone: "+919000000003",
        businessAddress: "14 Church St",
        country: "India",
        state: "Karnataka",
        city: "Bengaluru",
        postalCode: "560001",
        documents: [],
      },
      sellerUser.user.id
    );
    const approved = await applicationService.adminReviewApplication(
      app.id,
      admin.user.id,
      { action: "APPROVE" }
    );
    if (approved.kind !== "APPROVED") throw new Error("Expected approval");
    const sellerId = approved.seller.id;

    // CSRF guard blocks untrusted Origin with cookie auth
    const csrfBlockedReq = new NextRequest(
      "http://localhost:3001/api/seller/payout-settings",
      {
        method: "PATCH",
        headers: {
          Cookie: sellerUser.cookieHeader,
          Origin: "https://evil-attacker.example",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          bankAccountHolder: "Seller Gamma",
          bankName: "HDFC Bank",
          accountNumber: "123456789012",
          routingCode: "HDFC0001234",
          payoutSchedule: "WEEKLY",
        }),
      }
    );
    const csrfRes = await sellerPayoutSettingsPatch(csrfBlockedReq);
    expect(csrfRes.status).toBe(403);

    // Legitimate encrypted bank update
    const bankRes = await sellerPayoutSettingsPatch(
      sellerUser.makeRequest("/api/seller/payout-settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bankAccountHolder: "Seller Gamma",
          bankName: "HDFC Bank",
          accountNumber: "123456789012",
          routingCode: "HDFC0001234",
          payoutSchedule: "WEEKLY",
        }),
      })
    );
    expect(bankRes.status).toBe(200);

    // Profile fetch never leaks full account number
    const profileRes = await sellerProfileGet(
      sellerUser.makeRequest("/api/seller/profile")
    );
    const profileJson = await profileRes.json();
    expect(profileJson.data.profile.maskedAccountNumber).toBe("••••••9012");
    expect(JSON.stringify(profileJson)).not.toContain("123456789012");

    // Seller refund response never marks refund COMPLETED
    const order = await prisma.order.create({
      data: {
        orderNumber: "ORD-20261218-RF1",
        userId: buyer.user.id,
        status: "DELIVERED",
        paymentStatus: PaymentStatus.SUCCESS,
        shippingMethodName: "Standard",
        subtotalAmount: 2000,
        totalAmount: 2000,
        currency: "INR",
      },
    });
    await prisma.sellerOrder.create({
      data: {
        sellerOrderNumber: "ORD-20261218-RF1-S1",
        orderId: order.id,
        sellerId,
        status: "DELIVERED",
        subtotalAmount: 2000,
        commissionAmount: 200,
        netAmount: 1800,
        currency: "INR",
      },
    });
    const rfReq = await prisma.refundRequest.create({
      data: {
        refundNumber: "RF-20261218-TEST2",
        orderId: order.id,
        sellerId,
        requestedByUserId: buyer.user.id,
        amount: 500,
        currency: "INR",
        reason: "Minor packaging scratch",
        status: "REQUESTED",
      },
    });

    const respRes = await sellerRefundRespondPost(
      sellerUser.makeRequest(`/api/seller/refunds/${rfReq.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          response: "Endorsed partial refund for packaging dent",
          recommendedAction: "ENDORSE",
        }),
      }),
      { params: Promise.resolve({ id: rfReq.id }) }
    );
    expect(respRes.status).toBe(200);
    const respJson = await respRes.json();
    expect(respJson.data.status).toBe("UNDER_REVIEW");

    // Live dashboard analytics reflect actual DB orders
    const dashRes = await sellerDashboardGet(
      sellerUser.makeRequest("/api/seller/dashboard?range=30d")
    );
    expect(dashRes.status).toBe(200);
    const dashJson = await dashRes.json();
    expect(dashJson.data.kpis.totalSales).toBe(2000);
    expect(dashJson.data.kpis.deliveredOrders).toBe(1);
    expect(dashJson.data.kpis.refundRequests).toBe(1);
  });

  it("exposes only credential login and rejects social OAuth providers", async () => {
    const providersRes = await authProvidersGet();
    expect(providersRes.status).toBe(200);
    const providersJson = await providersRes.json();
    expect(providersJson.data).toEqual({ emailPassword: true });

    const socialReq = new NextRequest("http://localhost:3001/api/auth/sign-in/social", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: "http://localhost:3001",
      },
      body: JSON.stringify({
        provider: "google",
        callbackURL: "/seller/dashboard",
      }),
    });
    const socialRes = await authHandlerPost(socialReq);
    expect(socialRes.status).toBeGreaterThanOrEqual(400);
    expect(socialRes.status).toBeLessThan(500);
  });

  it("uploads seller media via S3 storage adapter and enforces upload auth rules", async () => {
    setMediaUploadAdapter({
      async uploadBuffer(buffer, options) {
        const key = buildS3ObjectKey({
          prefix: "ecommerce/crm",
          folder: options.folder,
          contentType: options.contentType,
          fileName: options.fileName,
        });
        const url = buildS3ObjectUrl(key, {
          bucket: "test-ecommerce-crm-bucket",
          region: "ap-south-1",
        });
        return {
          publicId: key,
          key,
          url,
          optimizedUrl: url,
          contentType: options.contentType,
          bytes: buffer.byteLength,
        };
      },
      async deleteAsset() {
        return;
      },
    });

    const unauthForm = new FormData();
    unauthForm.append(
      "file",
      new File([Buffer.from("png-bytes")], "product.png", { type: "image/png" })
    );
    unauthForm.append("purpose", "product");

    const unauthRes = await uploadPost(
      new Request("http://localhost:3001/api/uploads", {
        method: "POST",
        body: unauthForm,
      })
    );
    expect(unauthRes.status).toBe(400);

    const seller = await signInAsTestUser({
      email: "uploader@crm.dev",
      password: "Password@123",
      name: "Media Seller",
      role: "SELLER",
    });

    const authForm = new FormData();
    authForm.append(
      "file",
      new File([Buffer.from("webp-image-payload")], "camera.webp", {
        type: "image/webp",
      })
    );
    authForm.append("purpose", "product");

    const uploadRes = await uploadPost(
      seller.makeRequest("/api/uploads", {
        method: "POST",
        body: authForm,
      })
    );
    expect(uploadRes.status).toBe(201);
    const uploadJson = await uploadRes.json();
    expect(uploadJson.data.key).toMatch(/^ecommerce\/crm\/products\/.+\.webp$/);
    expect(uploadJson.data.publicId).toBe(uploadJson.data.key);
    expect(uploadJson.data.url).toBe(
      `https://test-ecommerce-crm-bucket.s3.ap-south-1.amazonaws.com/${uploadJson.data.key}`
    );
  });
});
