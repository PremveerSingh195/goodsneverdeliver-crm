import { CACHE_KEYS } from "@/constants";
import { cacheDelete, cacheDeleteByPattern } from "./redis";

/**
 * Invalidates shared storefront catalog cache keys in Redis so product/inventory
 * changes made in Seller CRM immediately reflect on e-commerce-backend & storefront.
 */
export async function invalidateStorefrontProductCaches(
  productId?: string,
  slug?: string
): Promise<void> {
  const deletions: Array<Promise<void>> = [
    cacheDeleteByPattern(`${CACHE_KEYS.PRODUCTS_LIST_PREFIX}*`),
    cacheDeleteByPattern(`${CACHE_KEYS.FEATURED_PRODUCTS}*`),
  ];
  if (productId) {
    deletions.push(cacheDelete(`${CACHE_KEYS.PRODUCT_DETAIL_PREFIX}${productId}`));
  }
  if (slug) {
    deletions.push(
      cacheDelete(`${CACHE_KEYS.PRODUCT_DETAIL_PREFIX}slug:${slug}`)
    );
  }
  await Promise.allSettled(deletions);
}

export async function invalidateCrmDashboardCaches(
  sellerId?: string
): Promise<void> {
  const deletions: Array<Promise<void>> = [
    cacheDelete(CACHE_KEYS.ADMIN_DASHBOARD),
  ];
  if (sellerId) {
    deletions.push(
      cacheDeleteByPattern(`${CACHE_KEYS.SELLER_DASHBOARD_PREFIX}${sellerId}:*`)
    );
  }
  await Promise.allSettled(deletions);
}
