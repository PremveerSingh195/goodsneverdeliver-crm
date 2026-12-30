import crypto from "node:crypto";
import {
  AuditActorRole,
  InventoryMovementType,
  type Prisma,
  ProductStatus,
} from "@/generated/prisma/client";
import { recordAuditLog } from "@/lib/audit";
import {
  invalidateCrmDashboardCaches,
  invalidateStorefrontProductCaches,
} from "@/lib/cache-invalidation";
import { deleteStorageAsset } from "@/lib/s3";
import { slugify } from "@/lib/crypto";
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from "@/lib/errors";
import { decimalToNumber } from "@/lib/money";
import { prisma } from "@/lib/prisma";
import type {
  BulkProductActionInput,
  CreateSellerProductInput,
  SellerProductListQuery,
  UpdateSellerProductInput,
} from "@/schemas/product.schema";

const productInclude = {
  category: { select: { id: true, name: true, slug: true } },
  brand: { select: { id: true, name: true, slug: true } },
  images: { orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }] },
  variants: { orderBy: { createdAt: "asc" } },
  attributes: { orderBy: { sortOrder: "asc" } },
  approvalHistory: {
    orderBy: { createdAt: "desc" },
    take: 10,
    include: { changedBy: { select: { name: true } } },
  },
} satisfies Prisma.ProductInclude;

type ProductWithRelations = Prisma.ProductGetPayload<{
  include: typeof productInclude;
}>;

function serializeSellerProduct(p: ProductWithRelations) {
  return {
    id: p.id,
    sellerId: p.sellerId,
    name: p.name,
    slug: p.slug,
    description: p.description,
    shortDescription: p.shortDescription,
    sku: p.sku,
    price: decimalToNumber(p.price),
    compareAtPrice: p.compareAtPrice ? decimalToNumber(p.compareAtPrice) : null,
    costPrice: p.costPrice ? decimalToNumber(p.costPrice) : null,
    stockQuantity: p.stockQuantity,
    reservedQuantity: p.reservedQuantity,
    availableQuantity: Math.max(0, p.stockQuantity - p.reservedQuantity),
    lowStockThreshold: p.lowStockThreshold,
    category: p.category,
    brand: p.brand,
    status: p.status,
    tags: p.tags,
    shippingInfo: p.shippingInfo,
    seoTitle: p.seoTitle,
    seoDescription: p.seoDescription,
    rejectionReason: p.rejectionReason,
    approvedAt: p.approvedAt,
    publishedAt: p.publishedAt,
    soldCount: p.soldCount,
    averageRating: decimalToNumber(p.averageRating),
    reviewCount: p.reviewCount,
    images: p.images,
    variants: p.variants.map((v) => ({
      ...v,
      price: decimalToNumber(v.price),
      compareAtPrice: v.compareAtPrice
        ? decimalToNumber(v.compareAtPrice)
        : null,
      availableQuantity: Math.max(0, v.stockQuantity - v.reservedQuantity),
    })),
    attributes: p.attributes,
    approvalHistory: p.approvalHistory,
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
  };
}

export class SellerProductService {
  async listTaxonomy() {
    const [categories, brands] = await Promise.all([
      prisma.category.findMany({
        where: { isActive: true },
        orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
        select: { id: true, name: true, slug: true, parentId: true },
      }),
      prisma.brand.findMany({
        where: { isActive: true },
        orderBy: { name: "asc" },
        select: { id: true, name: true, slug: true },
      }),
    ]);
    return { categories, brands };
  }

  async listProducts(sellerId: string, query: SellerProductListQuery) {
    const skip = (query.page - 1) * query.limit;
    const where: Prisma.ProductWhereInput = {
      sellerId,
      ...(query.status ? { status: query.status } : {}),
      ...(query.categoryId ? { categoryId: query.categoryId } : {}),
      ...(query.search
        ? {
            OR: [
              { name: { contains: query.search, mode: "insensitive" } },
              { sku: { contains: query.search, mode: "insensitive" } },
            ],
          }
        : {}),
    };

    let orderBy: Prisma.ProductOrderByWithRelationInput[] = [
      { createdAt: "desc" },
    ];
    if (query.sort === "price_asc") orderBy = [{ price: "asc" }];
    if (query.sort === "price_desc") orderBy = [{ price: "desc" }];
    if (query.sort === "stock_asc") orderBy = [{ stockQuantity: "asc" }];
    if (query.sort === "best_selling") orderBy = [{ soldCount: "desc" }];

    const [rows, total] = await Promise.all([
      prisma.product.findMany({
        where,
        include: productInclude,
        orderBy,
        skip,
        take: query.limit,
      }),
      prisma.product.count({ where }),
    ]);

    return {
      products: rows.map(serializeSellerProduct),
      total,
      page: query.page,
      limit: query.limit,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    };
  }

  async getProductById(sellerId: string, productId: string) {
    const product = await prisma.product.findFirst({
      where: { id: productId, sellerId },
      include: productInclude,
    });
    if (!product) {
      throw new NotFoundError("Product not found in your catalog");
    }
    return serializeSellerProduct(product);
  }

  async createProduct(
    sellerId: string,
    actorUserId: string,
    input: CreateSellerProductInput
  ) {
    const [category, settings, skuConflict] = await Promise.all([
      prisma.category.findUnique({ where: { id: input.categoryId } }),
      prisma.platformSettings.findUnique({ where: { id: "default" } }),
      prisma.product.findUnique({
        where: { sku: input.sku },
        select: { id: true },
      }),
    ]);

    if (!category) {
      throw new NotFoundError("Selected category not found");
    }
    if (skuConflict) {
      throw new ConflictError(`SKU "${input.sku}" is already in use`);
    }

    if (input.brandId) {
      const brand = await prisma.brand.findUnique({
        where: { id: input.brandId },
      });
      if (!brand) throw new NotFoundError("Selected brand not found");
    }

    const baseSlug = slugify(input.name) || `product-${Date.now()}`;
    const existingSlug = await prisma.product.findUnique({
      where: { slug: baseSlug },
      select: { id: true },
    });
    const finalSlug = existingSlug
      ? `${baseSlug}-${crypto.randomBytes(2).toString("hex")}`
      : baseSlug;

    const requireModeration = settings?.requireProductModeration ?? true;
    const initialStatus: ProductStatus =
      input.submissionAction === "SUBMIT_FOR_REVIEW"
        ? requireModeration
          ? ProductStatus.PENDING_REVIEW
          : ProductStatus.PUBLISHED
        : ProductStatus.DRAFT;

    const aggregateStock =
      input.variants.length > 0
        ? input.variants.reduce((sum, v) => sum + v.stockQuantity, 0)
        : input.stockQuantity;

    const created = await prisma.$transaction(async (tx) => {
      const product = await tx.product.create({
        data: {
          sellerId,
          name: input.name,
          slug: finalSlug,
          description: input.description,
          shortDescription: input.shortDescription ?? null,
          sku: input.sku,
          price: input.price,
          compareAtPrice: input.compareAtPrice ?? null,
          costPrice: input.costPrice ?? null,
          stockQuantity: aggregateStock,
          lowStockThreshold: input.lowStockThreshold,
          categoryId: input.categoryId,
          brandId: input.brandId ?? null,
          status: initialStatus,
          tags: input.tags,
          shippingInfo: input.shippingInfo ?? undefined,
          seoTitle: input.seoTitle ?? null,
          seoDescription: input.seoDescription ?? null,
          approvedAt:
            initialStatus === ProductStatus.PUBLISHED ? new Date() : null,
          publishedAt:
            initialStatus === ProductStatus.PUBLISHED ? new Date() : null,
          ...(input.images.length > 0
            ? {
                images: {
                  create: input.images.map((img, idx) => ({
                    url: img.url,
                    optimizedUrl: img.optimizedUrl,
                    publicId: img.publicId,
                    altText: img.altText ?? input.name,
                    sortOrder: img.sortOrder ?? idx,
                    isPrimary:
                      input.images.some((i) => i.isPrimary)
                        ? img.isPrimary
                        : idx === 0,
                  })),
                },
              }
            : {}),
          ...(input.attributes.length > 0
            ? {
                attributes: {
                  create: input.attributes.map((attr, idx) => ({
                    name: attr.name,
                    value: attr.value,
                    sortOrder: attr.sortOrder ?? idx,
                  })),
                },
              }
            : {}),
          ...(input.variants.length > 0
            ? {
                variants: {
                  create: input.variants.map((v) => ({
                    sku: v.sku,
                    name: v.name,
                    color: v.color ?? null,
                    size: v.size ?? null,
                    price: v.price,
                    compareAtPrice: v.compareAtPrice ?? null,
                    stockQuantity: v.stockQuantity,
                    lowStockThreshold: v.lowStockThreshold,
                    imageUrl: v.imageUrl ?? null,
                    imagePublicId: v.imagePublicId ?? null,
                    isActive: v.isActive,
                  })),
                },
              }
            : {}),
        },
        include: productInclude,
      });

      if (product.variants.length > 0) {
        for (const variant of product.variants) {
          if (variant.stockQuantity > 0) {
            await tx.inventoryMovement.create({
              data: {
                productId: product.id,
                variantId: variant.id,
                actorUserId,
                type: InventoryMovementType.INITIAL,
                quantityChange: variant.stockQuantity,
                stockBefore: 0,
                stockAfter: variant.stockQuantity,
                reason: "Initial seller variant stock",
              },
            });
          }
        }
      } else if (product.stockQuantity > 0) {
        await tx.inventoryMovement.create({
          data: {
            productId: product.id,
            actorUserId,
            type: InventoryMovementType.INITIAL,
            quantityChange: product.stockQuantity,
            stockBefore: 0,
            stockAfter: product.stockQuantity,
            reason: "Initial seller product stock",
          },
        });
      }

      await tx.productApprovalHistory.create({
        data: {
          productId: product.id,
          sellerId,
          fromStatus: null,
          toStatus: initialStatus,
          note:
            initialStatus === ProductStatus.PENDING_REVIEW
              ? "Submitted for platform review"
              : "Created as draft",
          changedByUserId: actorUserId,
        },
      });

      return product;
    });

    await Promise.allSettled([
      ...(created.status === ProductStatus.PUBLISHED
        ? [invalidateStorefrontProductCaches(created.id, created.slug)]
        : []),
      invalidateCrmDashboardCaches(sellerId),
    ]);
    await recordAuditLog({
      actorUserId,
      actorRole: AuditActorRole.SELLER,
      action: "SELLER_PRODUCT_CREATED",
      entityType: "Product",
      entityId: created.id,
      metadata: { sellerId, status: created.status, sku: created.sku },
    });

    return serializeSellerProduct(created);
  }

  async updateProduct(
    sellerId: string,
    actorUserId: string,
    productId: string,
    input: UpdateSellerProductInput
  ) {
    const existing = await prisma.product.findFirst({
      where: { id: productId, sellerId },
      include: { variants: true },
    });
    if (!existing) {
      throw new NotFoundError("Product not found in your catalog");
    }

    const settings = await prisma.platformSettings.findUnique({
      where: { id: "default" },
    });
    const requireModeration = settings?.requireProductModeration ?? true;

    let nextStatus = existing.status;
    if (input.submissionAction === "SAVE_DRAFT") {
      nextStatus = ProductStatus.DRAFT;
    } else if (input.submissionAction === "SUBMIT_FOR_REVIEW") {
      nextStatus = requireModeration
        ? ProductStatus.PENDING_REVIEW
        : ProductStatus.PUBLISHED;
    } else if (input.submissionAction === "PUBLISH") {
      if (existing.status === ProductStatus.REJECTED) {
        throw new ForbiddenError(
          "Rejected products must be edited and re-submitted for approval before publishing"
        );
      }
      if (
        requireModeration &&
        existing.status !== ProductStatus.APPROVED &&
        existing.status !== ProductStatus.PUBLISHED &&
        existing.status !== ProductStatus.ACTIVE
      ) {
        throw new ForbiddenError(
          "Product must be approved by an administrator before publishing"
        );
      }
      nextStatus = ProductStatus.PUBLISHED;
    } else if (input.submissionAction === "ARCHIVE") {
      nextStatus = ProductStatus.ARCHIVED;
    }

    const updated = await prisma.$transaction(async (tx) => {
      if (input.attributes) {
        await tx.productAttribute.deleteMany({ where: { productId } });
        if (input.attributes.length > 0) {
          await tx.productAttribute.createMany({
            data: input.attributes.map((a, idx) => ({
              productId,
              name: a.name,
              value: a.value,
              sortOrder: a.sortOrder ?? idx,
            })),
          });
        }
      }

      if (input.images) {
        await tx.productImage.deleteMany({ where: { productId } });
        if (input.images.length > 0) {
          await tx.productImage.createMany({
            data: input.images.map((img, idx) => ({
              productId,
              url: img.url,
              optimizedUrl: img.optimizedUrl,
              publicId: img.publicId,
              altText: img.altText ?? input.name ?? existing.name,
              sortOrder: img.sortOrder ?? idx,
              isPrimary: input.images!.some((i) => i.isPrimary)
                ? img.isPrimary
                : idx === 0,
              variantId: img.variantId ?? null,
            })),
          });
        }
      }

      if (input.variants) {
        const keepIds = new Set(
          input.variants.map((v) => v.id).filter(Boolean) as string[]
        );
        for (const oldVariant of existing.variants) {
          if (!keepIds.has(oldVariant.id)) {
            const hasOrders = await tx.orderItem.count({
              where: { variantId: oldVariant.id },
            });
            if (hasOrders > 0) {
              await tx.productVariant.update({
                where: { id: oldVariant.id },
                data: { isActive: false },
              });
            } else {
              await tx.productVariant.delete({ where: { id: oldVariant.id } });
            }
          }
        }

        for (const v of input.variants) {
          if (v.id) {
            await tx.productVariant.update({
              where: { id: v.id, productId },
              data: {
                sku: v.sku,
                name: v.name,
                color: v.color ?? null,
                size: v.size ?? null,
                price: v.price,
                compareAtPrice: v.compareAtPrice ?? null,
                lowStockThreshold: v.lowStockThreshold,
                imageUrl: v.imageUrl ?? null,
                imagePublicId: v.imagePublicId ?? null,
                isActive: v.isActive,
              },
            });
          } else {
            await tx.productVariant.create({
              data: {
                productId,
                sku: v.sku,
                name: v.name,
                color: v.color ?? null,
                size: v.size ?? null,
                price: v.price,
                compareAtPrice: v.compareAtPrice ?? null,
                stockQuantity: v.stockQuantity,
                lowStockThreshold: v.lowStockThreshold,
                imageUrl: v.imageUrl ?? null,
                imagePublicId: v.imagePublicId ?? null,
                isActive: v.isActive,
              },
            });
          }
        }
      }

      const saved = await tx.product.update({
        where: { id: productId },
        data: {
          ...(input.name !== undefined ? { name: input.name } : {}),
          ...(input.description !== undefined
            ? { description: input.description }
            : {}),
          ...(input.shortDescription !== undefined
            ? { shortDescription: input.shortDescription }
            : {}),
          ...(input.sku !== undefined ? { sku: input.sku } : {}),
          ...(input.categoryId !== undefined
            ? { categoryId: input.categoryId }
            : {}),
          ...(input.brandId !== undefined ? { brandId: input.brandId } : {}),
          ...(input.tags !== undefined ? { tags: input.tags } : {}),
          ...(input.price !== undefined ? { price: input.price } : {}),
          ...(input.compareAtPrice !== undefined
            ? { compareAtPrice: input.compareAtPrice }
            : {}),
          ...(input.costPrice !== undefined
            ? { costPrice: input.costPrice }
            : {}),
          ...(input.lowStockThreshold !== undefined
            ? { lowStockThreshold: input.lowStockThreshold }
            : {}),
          ...(input.shippingInfo !== undefined
            ? { shippingInfo: input.shippingInfo }
            : {}),
          ...(input.seoTitle !== undefined ? { seoTitle: input.seoTitle } : {}),
          ...(input.seoDescription !== undefined
            ? { seoDescription: input.seoDescription }
            : {}),
          status: nextStatus,
          ...(nextStatus === ProductStatus.PUBLISHED && !existing.publishedAt
            ? { publishedAt: new Date() }
            : {}),
        },
        include: productInclude,
      });

      if (nextStatus !== existing.status) {
        await tx.productApprovalHistory.create({
          data: {
            productId,
            sellerId,
            fromStatus: existing.status,
            toStatus: nextStatus,
            note: `Status updated by seller (${input.submissionAction ?? "UPDATE"})`,
            changedByUserId: actorUserId,
          },
        });
      }

      return saved;
    });

    await Promise.allSettled([
      invalidateStorefrontProductCaches(updated.id, updated.slug),
      invalidateCrmDashboardCaches(sellerId),
    ]);

    return serializeSellerProduct(updated);
  }

  async duplicateProduct(
    sellerId: string,
    actorUserId: string,
    productId: string
  ) {
    const source = await prisma.product.findFirst({
      where: { id: productId, sellerId },
      include: { attributes: true, images: true, variants: true },
    });
    if (!source) {
      throw new NotFoundError("Product not found in your catalog");
    }

    const suffix = crypto.randomBytes(3).toString("hex").toUpperCase();
    const copy = await prisma.product.create({
      data: {
        sellerId,
        name: `${source.name} (Copy)`,
        slug: `${source.slug}-copy-${suffix.toLowerCase()}`,
        description: source.description,
        shortDescription: source.shortDescription,
        sku: `${source.sku}-COPY-${suffix}`,
        price: source.price,
        compareAtPrice: source.compareAtPrice,
        costPrice: source.costPrice,
        stockQuantity: 0,
        lowStockThreshold: source.lowStockThreshold,
        categoryId: source.categoryId,
        brandId: source.brandId,
        status: ProductStatus.DRAFT,
        tags: source.tags,
        shippingInfo: source.shippingInfo ?? undefined,
        seoTitle: source.seoTitle,
        seoDescription: source.seoDescription,
        attributes: {
          create: source.attributes.map((a) => ({
            name: a.name,
            value: a.value,
            sortOrder: a.sortOrder,
          })),
        },
        variants: {
          create: source.variants.map((v, idx) => ({
            sku: `${v.sku}-COPY-${suffix}-${idx + 1}`,
            name: v.name,
            color: v.color,
            size: v.size,
            price: v.price,
            compareAtPrice: v.compareAtPrice,
            stockQuantity: 0,
            lowStockThreshold: v.lowStockThreshold,
            imageUrl: v.imageUrl,
            imagePublicId: v.imagePublicId,
            isActive: v.isActive,
          })),
        },
      },
      include: productInclude,
    });

    await prisma.productApprovalHistory.create({
      data: {
        productId: copy.id,
        sellerId,
        fromStatus: null,
        toStatus: ProductStatus.DRAFT,
        note: `Duplicated from ${source.sku}`,
        changedByUserId: actorUserId,
      },
    });

    return serializeSellerProduct(copy);
  }

  async bulkAction(
    sellerId: string,
    actorUserId: string,
    input: BulkProductActionInput
  ) {
    const ownedProducts = await prisma.product.findMany({
      where: { id: { in: input.productIds }, sellerId },
      select: { id: true, slug: true, status: true },
    });

    if (ownedProducts.length !== input.productIds.length) {
      throw new ForbiddenError(
        "One or more selected products do not belong to your seller account"
      );
    }

    const settings = await prisma.platformSettings.findUnique({
      where: { id: "default" },
    });
    const requireModeration = settings?.requireProductModeration ?? true;

    let updatedCount = 0;
    for (const prod of ownedProducts) {
      let targetStatus: ProductStatus = prod.status;
      if (input.action === "SUBMIT_FOR_REVIEW") {
        targetStatus = requireModeration
          ? ProductStatus.PENDING_REVIEW
          : ProductStatus.PUBLISHED;
      } else if (input.action === "PUBLISH") {
        if (
          prod.status === ProductStatus.REJECTED ||
          (requireModeration &&
            prod.status !== ProductStatus.APPROVED &&
            prod.status !== ProductStatus.PUBLISHED)
        ) {
          throw new BadRequestError(
            "Only approved products can be published while moderation is enabled"
          );
        }
        targetStatus = ProductStatus.PUBLISHED;
      } else if (input.action === "ARCHIVE") {
        targetStatus = ProductStatus.ARCHIVED;
      }

      if (targetStatus !== prod.status) {
        await prisma.$transaction([
          prisma.product.update({
            where: { id: prod.id },
            data: {
              status: targetStatus,
              ...(targetStatus === ProductStatus.PUBLISHED
                ? { publishedAt: new Date() }
                : {}),
            },
          }),
          prisma.productApprovalHistory.create({
            data: {
              productId: prod.id,
              sellerId,
              fromStatus: prod.status,
              toStatus: targetStatus,
              note: `Bulk seller action: ${input.action}`,
              changedByUserId: actorUserId,
            },
          }),
        ]);
        updatedCount += 1;
      }
    }

    await Promise.allSettled([
      invalidateStorefrontProductCaches(),
      invalidateCrmDashboardCaches(sellerId),
    ]);

    return { updatedCount };
  }

  async deleteProduct(sellerId: string, productId: string) {
    const product = await prisma.product.findFirst({
      where: { id: productId, sellerId },
      include: {
        images: true,
        _count: { select: { orderItems: true } },
      },
    });
    if (!product) {
      throw new NotFoundError("Product not found in your catalog");
    }

    if (product._count.orderItems > 0) {
      throw new ConflictError(
        "Product has existing customer orders and cannot be deleted; archive it instead"
      );
    }

    await prisma.product.delete({ where: { id: productId } });
    await Promise.allSettled([
      invalidateStorefrontProductCaches(product.id, product.slug),
      invalidateCrmDashboardCaches(sellerId),
    ]);

    for (const img of product.images) {
      await deleteStorageAsset(img.publicId).catch(() => undefined);
    }
  }
}

export const sellerProductService = new SellerProductService();
