import prismadb from "@/lib/prismadb";
import { corsPreflight, jsonError, jsonOk } from "@/lib/api-response";
import { queryCatalog } from "@/lib/catalog";
import { isSort, toStorefront } from "@/lib/storefront-settings";

export const dynamic = "force-dynamic";

const MAX_LIMIT = 60;

export async function OPTIONS() {
  return corsPreflight();
}

/**
 * Public catalog: search, filter, sort and paginate pairs.
 * Query: q, category, size (EU value), color, sort, limit, offset, includeSold (1/0).
 * Returns: { items, total, facets: { sizes, colors, categories } }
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

    const result = await queryCatalog(params.storeId, {
      q: sp.get("q")?.slice(0, 100) || undefined,
      category: sp.get("category") || undefined,
      size: sp.get("size") || undefined,
      color: sp.get("color") || undefined,
      sort: isSort(sortParam) ? sortParam : settings.defaultSort,
      limit: Number.isFinite(limitParam) && limitParam > 0 ? Math.min(limitParam, MAX_LIMIT) : settings.pageSize,
      offset: Number.isFinite(offsetParam) && offsetParam > 0 ? offsetParam : 0,
      includeSold:
        includeSoldParam === "1" ? true : includeSoldParam === "0" ? false : settings.showSoldOut,
    });

    return jsonOk(result);
  } catch (error) {
    console.log("[CATALOG_GET]", error);
    return jsonError("Could not load products", 500);
  }
}
