import prismadb from "@/lib/prismadb";
import type { CatalogSort } from "@/lib/storefront-settings";

/**
 * Storefront catalog: filtering, search ranking, sorting and facets.
 * Catalogs here are small, so the store's products are loaded once per
 * request and processed in memory.
 */

const productInclude = {
  images: true,
  category: true,
  color: true,
  size: true,
} as const;

type LoadedProduct = Awaited<ReturnType<typeof loadProducts>>[number];
export type CatalogItem = Omit<LoadedProduct, "orderItems"> & { isSold: boolean };

/**
 * Products that can appear in the shop: everything for sale, plus archived
 * products that were sold (an order containing them was paid). Products an
 * admin archived without any paid order are never returned.
 */
const loadProducts = (storeId: string) =>
  prismadb.product.findMany({
    where: {
      storeId,
      OR: [
        { isArchived: false },
        {
          isArchived: true,
          orderItems: {
            some: { order: { OR: [{ isPaid: true }, { paymentStatus: "completed" }] } },
          },
        },
      ],
    },
    include: productInclude,
    orderBy: { createdAt: "desc" },
  });

const toItem = (product: LoadedProduct): CatalogItem => ({
  ...product,
  isSold: product.isArchived,
});

const keywordsOf = (q: string) => q.toLowerCase().trim().split(/\s+/).filter(Boolean);

/**
 * Search rank for a product, or 0 when it doesn't match. Every keyword must
 * appear in the name, brand (category) or colour name.
 * exact name (400) > name starts with query (300) > a name word starts with
 * a keyword (200) > contains (100).
 */
export const searchRank = (item: CatalogItem, q: string): number => {
  const keywords = keywordsOf(q);
  if (keywords.length === 0) return 0;

  const name = item.name.toLowerCase();
  const brand = item.category?.name.toLowerCase() ?? "";
  const colour = item.color?.name.toLowerCase() ?? "";
  const haystack = `${name} ${brand} ${colour}`;

  if (!keywords.every((kw) => haystack.includes(kw))) return 0;

  const query = keywords.join(" ");
  if (name === query) return 400;
  if (name.startsWith(query)) return 300;
  const words = name.split(/\s+/);
  if (keywords.some((kw) => words.some((w) => w.startsWith(kw)))) return 200;
  return 100;
};

const sortItems = (items: CatalogItem[], sort: CatalogSort, q: string) => {
  const ranked = q
    ? new Map(items.map((item) => [item.id, searchRank(item, q)]))
    : null;

  return [...items].sort((a, b) => {
    // Pairs for sale always before sold ones.
    if (a.isSold !== b.isSold) return a.isSold ? 1 : -1;

    switch (sort) {
      case "price-asc":
        return Number(a.price) - Number(b.price);
      case "price-desc":
        return Number(b.price) - Number(a.price);
      case "newest":
        return b.createdAt.getTime() - a.createdAt.getTime();
      case "featured":
      default:
        if (ranked) {
          const diff = (ranked.get(b.id) ?? 0) - (ranked.get(a.id) ?? 0);
          if (diff !== 0) return diff;
        }
        if (a.isFeatured !== b.isFeatured) return a.isFeatured ? -1 : 1;
        return b.createdAt.getTime() - a.createdAt.getTime();
    }
  });
};

export type CatalogQuery = {
  q?: string;
  category?: string;
  size?: string;
  color?: string;
  sort: CatalogSort;
  limit: number;
  offset: number;
  includeSold: boolean;
};

export const queryCatalog = async (storeId: string, query: CatalogQuery) => {
  const q = query.q?.trim() ?? "";
  const all = (await loadProducts(storeId)).map(toItem);

  // Base set for facets: search + brand (+ sold), not size/colour.
  const base = all.filter(
    (item) =>
      (query.includeSold || !item.isSold) &&
      (!query.category || item.categoryId === query.category) &&
      (!q || searchRank(item, q) > 0)
  );

  const filtered = base.filter(
    (item) =>
      (!query.size || item.size?.value === query.size) &&
      (!query.color || item.colorId === query.color)
  );

  const sorted = sortItems(filtered, query.sort, q);

  const sizes = Array.from(new Set(base.map((i) => i.size?.value).filter(Boolean) as string[])).sort(
    (a, b) => parseFloat(a) - parseFloat(b)
  );

  const colorCounts = new Map<string, { id: string; name: string; value: string; count: number }>();
  const categoryCounts = new Map<string, { id: string; name: string; count: number }>();
  for (const item of base) {
    if (item.color) {
      const entry = colorCounts.get(item.color.id) ?? {
        id: item.color.id,
        name: item.color.name,
        value: item.color.value,
        count: 0,
      };
      entry.count += 1;
      colorCounts.set(item.color.id, entry);
    }
    if (item.category) {
      const entry = categoryCounts.get(item.category.id) ?? {
        id: item.category.id,
        name: item.category.name,
        count: 0,
      };
      entry.count += 1;
      categoryCounts.set(item.category.id, entry);
    }
  }

  return {
    items: sorted.slice(query.offset, query.offset + query.limit),
    total: sorted.length,
    facets: {
      sizes,
      colors: Array.from(colorCounts.values()).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)),
      categories: Array.from(categoryCounts.values()).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)),
    },
  };
};

/** Ranked suggestions for the search box: available pairs only. */
export const searchProducts = async (storeId: string, q: string, limit: number) => {
  if (!q.trim()) return [];
  const all = (await loadProducts(storeId)).map(toItem).filter((item) => !item.isSold);
  return sortItems(
    all.filter((item) => searchRank(item, q) > 0),
    "featured",
    q
  ).slice(0, limit);
};
