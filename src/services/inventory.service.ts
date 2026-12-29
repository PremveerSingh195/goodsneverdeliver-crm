import {
  InventoryMovementType,
  ProductStatus,
  SellerNotificationType,
} from "@/generated/prisma/client";
import { dispatchSellerNotification } from "@/jobs/queues";
import {
  invalidateCrmDashboardCaches,
  invalidateStorefrontProductCaches,
} from "@/lib/cache-invalidation";
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import type {
  AdjustInventoryInput,
  InventoryQueryInput,
} from "@/schemas/inventory.schema";

export class SellerInventoryService {
  async listInventory(sellerId: string, query: InventoryQueryInput) {
    const products = await prisma.product.findMany({
      where: {
        sellerId,
        status: { not: ProductStatus.ARCHIVED },
        ...(query.search
          ? {
              OR: [
                { name: { contains: query.search, mode: "insensitive" } },
                { sku: { contains: query.search, mode: "insensitive" } },
                {
                  variants: {
                    some: {
                      sku: { contains: query.search, mode: "insensitive" },
                    },
                  },
                },
              ],
            }
          : {}),
      },
      include: {
        images: { orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }], take: 1 },
        variants: { orderBy: { createdAt: "asc" } },
      },
      orderBy: { updatedAt: "desc" },
    });

    const rows: Array<{
      kind: "PRODUCT" | "VARIANT";
      productId: string;
      variantId: string | null;
      productName: string;
      variantName: string | null;
      sku: string;
      imageUrl: string | null;
      status: ProductStatus;
      stockQuantity: number;
      reservedQuantity: number;
      availableQuantity: number;
      soldCount: number;
      lowStockThreshold: number;
      stockState: "IN_STOCK" | "LOW_STOCK" | "OUT_OF_STOCK";
    }> = [];

    for (const p of products) {
      const thumb = p.images[0]?.optimizedUrl ?? null;
      if (p.variants.length > 0) {
        for (const v of p.variants) {
          const avail = Math.max(0, v.stockQuantity - v.reservedQuantity);
          const state =
            avail <= 0
              ? "OUT_OF_STOCK"
              : avail <= v.lowStockThreshold
                ? "LOW_STOCK"
                : "IN_STOCK";
          rows.push({
            kind: "VARIANT",
            productId: p.id,
            variantId: v.id,
            productName: p.name,
            variantName: v.name,
            sku: v.sku,
            imageUrl: v.imageUrl ?? thumb,
            status: p.status,
            stockQuantity: v.stockQuantity,
            reservedQuantity: v.reservedQuantity,
            availableQuantity: avail,
            soldCount: p.soldCount,
            lowStockThreshold: v.lowStockThreshold,
            stockState: state,
          });
        }
      } else {
        const avail = Math.max(0, p.stockQuantity - p.reservedQuantity);
        const state =
          avail <= 0
            ? "OUT_OF_STOCK"
            : avail <= p.lowStockThreshold
              ? "LOW_STOCK"
              : "IN_STOCK";
        rows.push({
          kind: "PRODUCT",
          productId: p.id,
          variantId: null,
          productName: p.name,
          variantName: null,
          sku: p.sku,
          imageUrl: thumb,
          status: p.status,
          stockQuantity: p.stockQuantity,
          reservedQuantity: p.reservedQuantity,
          availableQuantity: avail,
          soldCount: p.soldCount,
          lowStockThreshold: p.lowStockThreshold,
          stockState: state,
        });
      }
    }

    const filtered = rows.filter((r) => {
      if (query.stockState === "low") return r.stockState === "LOW_STOCK";
      if (query.stockState === "out") return r.stockState === "OUT_OF_STOCK";
      return true;
    });

    const total = filtered.length;
    const start = (query.page - 1) * query.limit;
    const items = filtered.slice(start, start + query.limit);

    return {
      items,
      total,
      summary: {
        totalItems: rows.length,
        lowStockCount: rows.filter((r) => r.stockState === "LOW_STOCK").length,
        outOfStockCount: rows.filter((r) => r.stockState === "OUT_OF_STOCK")
          .length,
      },
      page: query.page,
      limit: query.limit,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    };
  }

  async listMovements(
    sellerId: string,
    params: { productId?: string; page: number; limit: number }
  ) {
    const skip = (params.page - 1) * params.limit;
    const where = {
      product: { sellerId },
      ...(params.productId ? { productId: params.productId } : {}),
    };

    const [movements, total] = await Promise.all([
      prisma.inventoryMovement.findMany({
        where,
        include: {
          product: { select: { id: true, name: true, sku: true } },
          variant: { select: { id: true, name: true, sku: true } },
          actor: { select: { id: true, name: true, email: true } },
        },
        orderBy: { createdAt: "desc" },
        skip,
        take: params.limit,
      }),
      prisma.inventoryMovement.count({ where }),
    ]);

    return {
      movements,
      total,
      page: params.page,
      limit: params.limit,
      totalPages: Math.max(1, Math.ceil(total / params.limit)),
    };
  }

  async adjustStock(
    sellerId: string,
    actorUserId: string,
    input: AdjustInventoryInput
  ) {
    const outcome = await prisma.$transaction(async (tx) => {
      const productRows = await tx.$queryRaw<
        Array<{
          id: string;
          sellerId: string | null;
          name: string;
          slug: string;
          sku: string;
          stockQuantity: number;
          reservedQuantity: number;
          lowStockThreshold: number;
        }>
      >`
        SELECT id, "sellerId", name, slug, sku, "stockQuantity", "reservedQuantity", "lowStockThreshold"
        FROM "products"
        WHERE id = ${input.productId}
        FOR UPDATE
      `;
      const product = productRows[0];
      if (!product) {
        throw new NotFoundError("Product not found");
      }
      if (product.sellerId !== sellerId) {
        throw new ForbiddenError(
          "You do not have permission to adjust inventory for this product"
        );
      }

      if (input.variantId) {
        const variantRows = await tx.$queryRaw<
          Array<{
            id: string;
            productId: string;
            name: string;
            sku: string;
            stockQuantity: number;
            reservedQuantity: number;
            lowStockThreshold: number;
          }>
        >`
          SELECT id, "productId", name, sku, "stockQuantity", "reservedQuantity", "lowStockThreshold"
          FROM "product_variants"
          WHERE id = ${input.variantId}
          FOR UPDATE
        `;
        const variant = variantRows[0];
        if (!variant || variant.productId !== product.id) {
          throw new BadRequestError("Variant does not belong to this product");
        }

        const nextStock = variant.stockQuantity + input.quantityDelta;
        if (nextStock < variant.reservedQuantity) {
          throw new ConflictError(
            `Stock cannot drop below reserved quantity (${variant.reservedQuantity})`
          );
        }

        const updatedVariant = await tx.productVariant.update({
          where: { id: variant.id },
          data: { stockQuantity: nextStock },
        });

        // Keep aggregate parent product stock synchronized across variants
        const allVariants = await tx.productVariant.findMany({
          where: { productId: product.id },
          select: { stockQuantity: true },
        });
        const totalVariantStock = allVariants.reduce(
          (sum, v) => sum + v.stockQuantity,
          0
        );
        await tx.product.update({
          where: { id: product.id },
          data: { stockQuantity: totalVariantStock },
        });

        await tx.inventoryMovement.create({
          data: {
            productId: product.id,
            variantId: variant.id,
            actorUserId,
            type:
              input.type === "RESTOCK"
                ? InventoryMovementType.RESTOCK
                : InventoryMovementType.ADJUSTMENT,
            quantityChange: input.quantityDelta,
            stockBefore: variant.stockQuantity,
            stockAfter: nextStock,
            reason: input.reason,
          },
        });

        const available = nextStock - variant.reservedQuantity;
        return {
          productId: product.id,
          productSlug: product.slug,
          updated: updatedVariant,
          lowStockAlert:
            available <= variant.lowStockThreshold
              ? {
                  name: `${product.name} (${variant.name})`,
                  sku: variant.sku,
                  available,
                  threshold: variant.lowStockThreshold,
                }
              : null,
        };
      }

      const nextStock = product.stockQuantity + input.quantityDelta;
      if (nextStock < product.reservedQuantity) {
        throw new ConflictError(
          `Stock cannot drop below reserved quantity (${product.reservedQuantity})`
        );
      }

      const updatedProduct = await tx.product.update({
        where: { id: product.id },
        data: { stockQuantity: nextStock },
      });

      await tx.inventoryMovement.create({
        data: {
          productId: product.id,
          actorUserId,
          type:
            input.type === "RESTOCK"
              ? InventoryMovementType.RESTOCK
              : InventoryMovementType.ADJUSTMENT,
          quantityChange: input.quantityDelta,
          stockBefore: product.stockQuantity,
          stockAfter: nextStock,
          reason: input.reason,
        },
      });

      const available = nextStock - product.reservedQuantity;
      return {
        productId: product.id,
        productSlug: product.slug,
        updated: updatedProduct,
        lowStockAlert:
          available <= product.lowStockThreshold
            ? {
                name: product.name,
                sku: product.sku,
                available,
                threshold: product.lowStockThreshold,
              }
            : null,
      };
    });

    await Promise.allSettled([
      invalidateStorefrontProductCaches(outcome.productId, outcome.productSlug),
      invalidateCrmDashboardCaches(sellerId),
    ]);

    if (outcome.lowStockAlert) {
      const settings = await prisma.platformSettings.findUnique({
        where: { id: "default" },
        select: { sellerLowStockNotifications: true },
      });
      if (settings?.sellerLowStockNotifications !== false) {
        await dispatchSellerNotification({
          sellerId,
          type: SellerNotificationType.LOW_STOCK,
          title: `Low Stock Alert: ${outcome.lowStockAlert.sku}`,
          message: `${outcome.lowStockAlert.name} has ${outcome.lowStockAlert.available} unit(s) available (threshold: ${outcome.lowStockAlert.threshold}).`,
          linkUrl: "/seller/inventory",
        });
      }
    }

    return outcome.updated;
  }
}

export const sellerInventoryService = new SellerInventoryService();
