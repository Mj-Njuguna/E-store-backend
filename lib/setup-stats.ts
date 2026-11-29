import prismadb from "@/lib/prismadb";

export type Usage = { products: number; pairs: number };

/**
 * How much each brand, size and colour is used: products for sale (not
 * hidden) and pairs in stock. Feeds the Brands, Sizes and Colours pages.
 */
export const getSetupStats = async (storeId: string) => {
  const products = await prismadb.product.findMany({
    where: { storeId, isArchived: false },
    select: { categoryId: true, colorId: true, variants: { select: { sizeId: true, stock: true } } },
  });

  const add = (map: Map<string, Usage>, id: string, pairs: number, product = true) => {
    const u = map.get(id) ?? { products: 0, pairs: 0 };
    u.products += product ? 1 : 0;
    u.pairs += pairs;
    map.set(id, u);
  };

  const byCategory = new Map<string, Usage>();
  const byColor = new Map<string, Usage>();
  const bySize = new Map<string, Usage>();
  for (const p of products) {
    const pairs = p.variants.reduce((n, v) => n + v.stock, 0);
    add(byCategory, p.categoryId, pairs);
    add(byColor, p.colorId, pairs);
    for (const v of p.variants) add(bySize, v.sizeId, v.stock);
  }
  const none: Usage = { products: 0, pairs: 0 };
  return {
    category: (id: string) => byCategory.get(id) ?? none,
    color: (id: string) => byColor.get(id) ?? none,
    size: (id: string) => bySize.get(id) ?? none,
    totalProducts: products.length,
  };
};
