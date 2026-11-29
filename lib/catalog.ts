import prismadb from "@/lib/prismadb";
import type { CatalogSort } from "@/lib/storefront-settings";
import { GENDER_LABELS, SHOP_GENDERS, matchesGender, type ShopGender } from "@/lib/gender";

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
  /** Who it's for (OR): male, female, kids. Unisex pairs match male and female. Empty = all. */
  genders: ShopGender[];
  /** Category ids (OR). Empty = all. */
  categories: string[];
  /** EU size values (OR). Empty = all. */
  sizes: string[];
  /** Colour ids (OR). Empty = all. */
  colors: string[];
  minPrice?: number;
  maxPrice?: number;
  sort: CatalogSort;
  /** 0 is allowed: returns no items but the total and facets ("Show N pairs"). */
  limit: number;
  offset: number;
  includeSold: boolean;
};

type Dimension = "gender" | "category" | "size" | "color" | "price";

/**
 * Filter, sort and page the catalog.
 *
 * Filters are OR within a dimension (size 38 or 39.5) and AND across
 * dimensions. Facets are disjunctive: each dimension's counts apply every
 * other active filter but not its own, so selecting one size still shows how
 * many pairs the other sizes would add.
 */
export const queryCatalog = async (storeId: string, query: CatalogQuery) => {
  const q = query.q?.trim() ?? "";
  const all = (await loadProducts(storeId)).map(toItem);

  // Items in scope at all: search match (+ sold setting). Facet values come from here.
  const scope = all.filter(
    (item) => (query.includeSold || !item.isSold) && (!q || searchRank(item, q) > 0)
  );

  const price = (item: CatalogItem) => Number(item.price);
  const passes: Record<Dimension, (item: CatalogItem) => boolean> = {
    gender: (item) => query.genders.length === 0 || query.genders.some((g) => matchesGender(item.gender, g)),
    category: (item) => query.categories.length === 0 || query.categories.includes(item.categoryId),
    size: (item) => query.sizes.length === 0 || query.sizes.includes(item.size?.value ?? ""),
    color: (item) => query.colors.length === 0 || query.colors.includes(item.colorId),
    price: (item) =>
      (query.minPrice === undefined || price(item) >= query.minPrice) &&
      (query.maxPrice === undefined || price(item) <= query.maxPrice),
  };
  const dimensions = Object.keys(passes) as Dimension[];

  /** Items matching every active filter except `skip`. */
  const matchingExcept = (skip?: Dimension) =>
    scope.filter((item) => dimensions.every((d) => d === skip || passes[d](item)));

  const filtered = matchingExcept();
  const sorted = sortItems(filtered, query.sort, q);

  // Facet values: everything in scope (count 0 allowed, so selected chips never vanish).
  const countBy = <T,>(items: CatalogItem[], key: (item: CatalogItem) => T | undefined) => {
    const counts = new Map<T, number>();
    for (const item of items) {
      const k = key(item);
      if (k !== undefined) counts.set(k, (counts.get(k) ?? 0) + 1);
    }
    return counts;
  };

  const sizeValues = Array.from(
    new Set(scope.map((i) => i.size?.value).filter(Boolean) as string[])
  ).sort((a, b) => parseFloat(a) - parseFloat(b));
  const sizeCountMap = countBy(matchingExcept("size"), (i) => i.size?.value);
  const sizeCounts = sizeValues.map((value) => ({ value, count: sizeCountMap.get(value) ?? 0 }));

  const colorMeta = new Map<string, { id: string; name: string; value: string }>();
  const categoryMeta = new Map<string, { id: string; name: string }>();
  for (const item of scope) {
    if (item.color) colorMeta.set(item.color.id, { id: item.color.id, name: item.color.name, value: item.color.value });
    if (item.category) categoryMeta.set(item.category.id, { id: item.category.id, name: item.category.name });
  }
  const colorCountMap = countBy(matchingExcept("color"), (i) => i.colorId);
  const categoryCountMap = countBy(matchingExcept("category"), (i) => i.categoryId);

  const colors = Array.from(colorMeta.values())
    .map((c) => ({ ...c, count: colorCountMap.get(c.id) ?? 0 }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  const categories = Array.from(categoryMeta.values())
    .map((c) => ({ ...c, count: categoryCountMap.get(c.id) ?? 0 }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));

  const genderScope = matchingExcept("gender");
  const genders = SHOP_GENDERS.map((value) => ({
    value,
    name: GENDER_LABELS[value],
    count: genderScope.filter((item) => matchesGender(item.gender, value)).length,
  })).filter((g) => g.count > 0 || query.genders.includes(g.value));

  const priced = matchingExcept("price").map(price);
  const priceBounds = priced.length
    ? { min: Math.min(...priced), max: Math.max(...priced) }
    : { min: 0, max: 0 };

  return {
    items: query.limit > 0 ? sorted.slice(query.offset, query.offset + query.limit) : [],
    total: sorted.length,
    facets: {
      genders,
      sizes: sizeValues,
      sizeCounts,
      colors,
      categories,
      price: priceBounds,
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
