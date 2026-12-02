import { corsPreflight, jsonError, jsonOk } from "@/lib/api-response";
import { searchProducts } from "@/lib/catalog";

export const dynamic = "force-dynamic";

const DEFAULT_LIMIT = 6;
const MAX_LIMIT = 20;

export async function OPTIONS() {
  return corsPreflight();
}

/** Ranked search suggestions: GET ?query=&limit= -> Product[] (available pairs only). */
export async function GET(
  req: Request,
  { params }: { params: { storeId: string } }
) {
  try {
    const sp = new URL(req.url).searchParams;
    const query = (sp.get("query") ?? "").slice(0, 100);
    const limitParam = Number.parseInt(sp.get("limit") ?? "", 10);
    const limit = Number.isFinite(limitParam) && limitParam > 0 ? Math.min(limitParam, MAX_LIMIT) : DEFAULT_LIMIT;

    return jsonOk(await searchProducts(params.storeId, query, limit));
  } catch (error) {
    console.error("[PRODUCTS_SEARCH]", error);
    return jsonError("Search is unavailable", 500);
  }
}
