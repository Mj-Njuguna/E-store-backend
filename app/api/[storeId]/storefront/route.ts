import prismadb from "@/lib/prismadb";
import { corsPreflight, jsonError, jsonOk } from "@/lib/api-response";
import { toStorefront } from "@/lib/storefront-settings";

export const dynamic = "force-dynamic";

export async function OPTIONS() {
  return corsPreflight();
}

/** Public storefront configuration (branding, home page, catalog, announcement). */
export async function GET(
  _req: Request,
  { params }: { params: { storeId: string } }
) {
  try {
    const store = await prismadb.store.findUnique({ where: { id: params.storeId } });
    if (!store) {
      return jsonError("Store not found", 404);
    }
    return jsonOk(toStorefront(store));
  } catch (error) {
    console.error("[STOREFRONT_GET]", error);
    return jsonError("Could not load the store", 500);
  }
}
