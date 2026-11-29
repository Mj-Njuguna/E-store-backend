import type { Prisma, PrismaClient } from "@prisma/client";

import prismadb from "@/lib/prismadb";

/**
 * Stock for products that come in several sizes.
 *
 * - `Variant.stock` is how many pairs of a size are on the shelf. Only a
 *   confirmed M-Pesa payment reduces it (see `takeStockForOrder`).
 * - While a payment prompt is open, the pairs in it are held: a pending order
 *   younger than HOLD_MS counts against availability. Failed or abandoned
 *   prompts stop counting by themselves once they're older, so nothing needs
 *   cleaning up.
 * - available = stock - held. Shoppers only ever see and buy `available`.
 */

/** How long an open payment prompt holds its pairs (Daraja prompts expire well before this). */
export const HOLD_MS = 4 * 60 * 1000;

type Db = PrismaClient | Prisma.TransactionClient;

/** Pairs held by open payment prompts, per variant id. */
export const heldByVariant = async (variantIds: string[], db: Db = prismadb, now = Date.now()) => {
  const held = new Map<string, number>();
  if (variantIds.length === 0) return held;
  const rows = await db.orderItem.groupBy({
    by: ["variantId"],
    where: {
      variantId: { in: variantIds },
      order: { paymentStatus: "pending", createdAt: { gt: new Date(now - HOLD_MS) } },
    },
    _sum: { quantity: true },
  });
  for (const row of rows) {
    if (row.variantId) held.set(row.variantId, row._sum.quantity ?? 0);
  }
  return held;
};

/** Effective unit price: the size's own price, else the product's. */
export const effectivePrice = (variant: { price: Prisma.Decimal | null }, product: { price: Prisma.Decimal }) =>
  variant.price ?? product.price;

type VariantRow = {
  id: string;
  sizeId: string;
  stock: number;
  price: Prisma.Decimal | null;
  size: { id: string; name: string; value: string } | null;
};

/** Public shape of one size, with what can be bought right now. */
export const toPublicVariant = (variant: VariantRow, product: { price: Prisma.Decimal }, held: Map<string, number>) => ({
  id: variant.id,
  sizeId: variant.sizeId,
  size: variant.size,
  available: Math.max(0, variant.stock - (held.get(variant.id) ?? 0)),
  price: String(effectivePrice(variant, product)),
  hasOwnPrice: variant.price !== null,
});

export type PublicVariant = ReturnType<typeof toPublicVariant>;

/** EU size order (38 < 38.5 < 39), falling back to the name. */
export const bySize = (a: { size: { value: string; name: string } | null }, b: { size: { value: string; name: string } | null }) =>
  parseFloat(a.size?.value ?? "") - parseFloat(b.size?.value ?? "") || (a.size?.name ?? "").localeCompare(b.size?.name ?? "");

type SizeRow = { id: string; name: string; value: string };

/** A product as the storefront sees it (see `toPublicProduct`). */
export type PublicProductOf<P> = Omit<P, "variants" | "size"> & {
  variants: PublicVariant[];
  /** EU size values in stock. */
  sizes: string[];
  /** Pairs available across all sizes. */
  available: number;
  /** Cheapest and dearest size in stock (all sizes when sold out). */
  priceMin: number;
  priceMax: number;
  isSold: boolean;
  size: SizeRow | null;
};

/**
 * A product as the storefront sees it: sizes with availability, sold out when
 * no size is available, and legacy single-size fields for older storefronts.
 */
export const toPublicProduct = <
  P extends { price: Prisma.Decimal; isArchived: boolean; variants: VariantRow[]; size?: unknown }
>(product: P, held: Map<string, number>): PublicProductOf<P> => {
  const variants = [...product.variants].sort(bySize).map((v) => toPublicVariant(v, product, held));
  const inStock = variants.filter((v) => v.available > 0);
  const prices = (inStock.length ? inStock : variants).map((v) => Number(v.price));
  const { variants: _raw, ...rest } = product;
  return {
    ...rest,
    variants,
    sizes: inStock.map((v) => v.size?.value).filter(Boolean) as string[],
    available: inStock.reduce((n, v) => n + v.available, 0),
    priceMin: prices.length ? Math.min(...prices) : Number(product.price),
    priceMax: prices.length ? Math.max(...prices) : Number(product.price),
    isSold: inStock.length === 0,
    // Older storefronts read one size per product: the first size in stock.
    size: inStock[0]?.size ?? variants[0]?.size ?? (product.size as SizeRow | null | undefined) ?? null,
  } as PublicProductOf<P>;
};

export const variantInclude = { variants: { include: { size: true } } } as const;

/** Load products' holds and shape them for the storefront. */
export const withInventory = async <
  P extends { price: Prisma.Decimal; isArchived: boolean; variants: VariantRow[]; size?: unknown }
>(products: P[]): Promise<PublicProductOf<P>[]> => {
  const held = await heldByVariant(products.flatMap((p) => p.variants.map((v) => v.id)));
  return products.map((p) => toPublicProduct(p, held));
};

/**
 * Take the pairs of a paid order off the shelf. Called once per order (the
 * caller flips the order to "completed" atomically first). Never goes below
 * zero; if a size was somehow oversold it is logged for the store to resolve.
 */
export const takeStockForOrder = async (
  items: { productId: string; variantId: string | null; quantity: number }[],
  db: Db = prismadb
) => {
  for (const item of items) {
    let variantId = item.variantId;
    if (!variantId) {
      // Orders from before sizes had stock: the product's only size.
      const only = await db.variant.findMany({ where: { productId: item.productId }, select: { id: true }, take: 2 });
      if (only.length !== 1) continue;
      variantId = only[0].id;
    }
    const taken = await db.variant.updateMany({
      where: { id: variantId, stock: { gte: item.quantity } },
      data: { stock: { decrement: item.quantity } },
    });
    if (taken.count === 0) {
      console.error("[INVENTORY] oversold", { variantId, quantity: item.quantity });
      await db.variant.updateMany({ where: { id: variantId }, data: { stock: 0 } });
    }
  }
};
