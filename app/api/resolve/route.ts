import prismadb from "@/lib/prismadb";
import { corsPreflight, jsonError, jsonOk } from "@/lib/api-response";

export const dynamic = "force-dynamic";

export async function OPTIONS() {
  return corsPreflight();
}

/**
 * Which shop a storefront request is for. The storefront middleware asks
 * with the visitor's host (custom domain) or a shop address name (subdomain
 * or ?store= preview). Only live shops resolve; pending and suspended shops
 * look like they don't exist.
 * GET /api/resolve?host=kicksbyjoy.co.ke  |  ?slug=kicks  ->  { storeId, slug, name }
 */
export async function GET(req: Request) {
  try {
    const sp = new URL(req.url).searchParams;
    const host = (sp.get("host") ?? "").toLowerCase().replace(/:\d+$/, "").replace(/^www\./, "").slice(0, 253);
    const slug = (sp.get("slug") ?? "").toLowerCase().slice(0, 63);
    if (!host && !slug) return jsonError("Give a host or a slug", 400);

    const store = await prismadb.store.findFirst({
      where: { status: "live", ...(host ? { customDomain: host } : { slug }) },
      select: { id: true, slug: true, name: true, displayName: true },
    });
    if (!store) return jsonError("No shop here", 404);
    return jsonOk({ storeId: store.id, slug: store.slug, name: store.displayName || store.name });
  } catch (error) {
    console.error("[RESOLVE]", error);
    return jsonError("Could not look up the shop", 500);
  }
}
