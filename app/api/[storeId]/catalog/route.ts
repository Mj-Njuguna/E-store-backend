import prismadb from "@/lib/prismadb";
import { corsPreflight, jsonError, jsonOk } from "@/lib/api-response";
import { queryCatalog } from "@/lib/catalog";
import { isSort, toStorefront } from "@/lib/storefront-settings";
import { isShopGender } from "@/lib/gender";

export const dynamic = "force-dynamic";

const MAX_LIMIT = 60;

export async function OPTIONS() {
  return corsPreflight();
}

/**
 * Public catalog: search, filter, sort and paginate pairs.
 * Query: q, gender (male, female, kids; unisex pairs match male and female), category, size (EU values), color — each comma-separated for multi-select —
 * minPrice, maxPrice (KES), sort, limit (0 = counts only), offset, includeSold (1/0).
 * Returns: { items, total, facets: { genders, sizes, sizeCounts, colors, categories, price } }
 */
export async function GET(
  req: Request,
  { params }: { params: { storeId: string } }
) {
  try {
    const store = await prismadb.store.findUnique({ where: { id: params.storeId } });
    if (!store) {
      return jsonError("Store not found", 404);
    }
    const settings = toStorefront(store).catalog;

    const sp = new URL(req.url).searchParams;
    const sortParam = sp.get("sort");
    const limitParam = Number.parseInt(sp.get("limit") ?? "", 10);
    const offsetParam = Number.parseInt(sp.get("offset") ?? "", 10);
    const includeSoldParam = sp.get("includeSold");

    const list = (key: string) =>
      (sp.get(key) ?? "")
        .split(",")
        .map((v) => v.trim())
        .filter(Boolean)
        .slice(0, 50);
    const money = (key: string) => {
      const raw = sp.get(key);
      if (raw === null || raw.trim() === "") return undefined;
      const value = Number(raw);
      return Number.isFinite(value) && value >= 0 ? value : undefined;
    };

    const result = await queryCatalog(params.storeId, {
      q: sp.get("q")?.slice(0, 100) || undefined,
      genders: list("gender").filter(isShopGender),
      categories: list("category"),
      sizes: list("size"),
      colors: list("color"),
      minPrice: money("minPrice"),
      maxPrice: money("maxPrice"),
      sort: isSort(sortParam) ? sortParam : settings.defaultSort,
      limit:
        Number.isFinite(limitParam) && limitParam >= 0 ? Math.min(limitParam, MAX_LIMIT) : settings.pageSize,
      offset: Number.isFinite(offsetParam) && offsetParam > 0 ? offsetParam : 0,
      includeSold:
        includeSoldParam === "1" ? true : includeSoldParam === "0" ? false : settings.showSoldOut,
    });

    return jsonOk(result);
  } catch (error) {
    console.error("[CATALOG_GET]", error);
    return jsonError("Could not load products", 500);
  }
}
