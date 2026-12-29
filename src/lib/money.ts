export function toMinorUnits(
  amount: number | string | { toString(): string }
): number {
  const numeric =
    typeof amount === "number" ? amount : Number(amount.toString());
  if (!Number.isFinite(numeric)) {
    throw new Error(`Invalid monetary amount: ${String(amount)}`);
  }
  return Math.round(numeric * 100);
}

export function fromMinorUnits(minorUnits: number): number {
  return Math.round(minorUnits) / 100;
}

export function roundCurrency(amount: number): number {
  return fromMinorUnits(toMinorUnits(amount));
}

export function decimalToNumber(
  value: { toString(): string } | number | null | undefined
): number {
  if (value === null || value === undefined) {
    return 0;
  }
  return typeof value === "number" ? value : Number(value.toString());
}

type DecimalLike = { toString(): string } | number;

/**
 * Converts Prisma Decimal monetary/rating fields on a product row into plain numbers
 * so Next.js Server Components can pass them safely to Client Components.
 */
export function serializeProductDecimals<
  T extends {
    price: DecimalLike;
    compareAtPrice?: DecimalLike | null;
    costPrice?: DecimalLike | null;
    averageRating?: DecimalLike | null;
  },
>(product: T) {
  return {
    ...product,
    price: decimalToNumber(product.price),
    compareAtPrice:
      product.compareAtPrice !== null && product.compareAtPrice !== undefined
        ? decimalToNumber(product.compareAtPrice)
        : null,
    costPrice:
      product.costPrice !== null && product.costPrice !== undefined
        ? decimalToNumber(product.costPrice)
        : null,
    averageRating: decimalToNumber(product.averageRating),
  };
}

export function formatCurrency(
  amount: number | string | { toString(): string } | null | undefined,
  currency = "INR"
): string {
  const value = decimalToNumber(amount);
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}
