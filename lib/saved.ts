import prismadb from "@/lib/prismadb";
import { variantInclude, withInventory } from "@/lib/inventory";

/**
 * Shoppers' saved products (wishlist). Every function takes the shopper from a
 * verified sign-in (requireShopper), never from the request body.
 */

/** Most products one shopper can keep saved in one store. */
export const MAX_SAVED = 200;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isId = (value: unknown): value is string => typeof value === "string" && UUID.test(value);

const productInclude = { images: true, category: true, color: true, size: true, ...variantInclude } as const;

/** The shopper's saved products, newest first; product is null once the shop archives it. */
export const listSaved = async (storeId: string, userId: string) => {
  const rows = await prismadb.savedItem.findMany({
    where: { storeId, userId },
    include: { product: { include: productInclude } },
    orderBy: { createdAt: "desc" },
    take: MAX_SAVED,
  });
  const shaped = await withInventory(rows.map((r) => r.product));
  const byId = new Map(shaped.map((p) => [p.id, p]));
  return rows.map((r) => {
    const product = byId.get(r.productId);
    return {
      productId: r.productId,
      name: r.product.name,
      savedAt: r.createdAt.toISOString(),
      savedPrice: Number(r.price),
      savedSold: r.wasSold,
      product: product && !product.isArchived ? product : null,
    };
  });
};

/** This store's live (not archived) products among the ids, shaped like the storefront sees them. */
export const liveProducts = async (storeId: string, ids: string[]) => {
  if (ids.length === 0) return [];
  const products = await prismadb.product.findMany({
    where: { storeId, id: { in: ids }, isArchived: false },
    include: productInclude,
  });
  return withInventory(products);
};

/** What the marker compares against later: the lowest price now, and whether it is sold out. */
export const snapshotOf = (product: { priceMin: number; isSold: boolean }) => ({
  price: product.priceMin,
  wasSold: product.isSold,
});

export const savedCount = (storeId: string, userId: string) =>
  prismadb.savedItem.count({ where: { storeId, userId } });
