import prismadb from "@/lib/prismadb";
import { corsPreflight, jsonError, jsonOk } from "@/lib/api-response";
import { requireShopper } from "@/lib/shopper-orders";
import { MAX_SAVED, isId, listSaved, liveProducts, savedCount, snapshotOf } from "@/lib/saved";

export const dynamic = "force-dynamic";

export async function OPTIONS() {
  return corsPreflight();
}

/** The signed-in shopper's saved products, newest first. */
export async function GET(req: Request, { params }: { params: { storeId: string } }) {
  try {
    const auth = await requireShopper(req, params.storeId);
    if ("error" in auth) return auth.error;
    return jsonOk(await listSaved(params.storeId, auth.userId));
  } catch (error) {
    console.error("[ME_SAVED_GET]", error);
    return jsonError("Could not load your saved items", 500);
  }
}

type Incoming = { productId: string; price?: number; sold?: boolean; savedAt?: Date };

const parseItems = (body: unknown): Incoming[] | null => {
  const items = (body as { items?: unknown })?.items;
  if (!Array.isArray(items) || items.length > MAX_SAVED) return null;
  const seen = new Set<string>();
  const out: Incoming[] = [];
  for (const raw of items) {
    const item = raw as Record<string, unknown>;
    if (!isId(item?.productId) || seen.has(item.productId)) continue;
    seen.add(item.productId);
    const price = typeof item.price === "number" && Number.isFinite(item.price) && item.price >= 0 ? item.price : undefined;
    const sold = typeof item.sold === "boolean" ? item.sold : undefined;
    const at = typeof item.savedAt === "string" ? new Date(item.savedAt) : null;
    const savedAt = at && !Number.isNaN(at.getTime()) && at.getTime() <= Date.now() ? at : undefined;
    out.push({ productId: item.productId, price, sold, savedAt });
  }
  return out;
};

/**
 * Merge saves made on a device before sign-in into the account. Body:
 * { items: [{ productId, price?, sold?, savedAt? }] }. Unknown, archived and
 * already-saved products are skipped; the price/sold snapshot only feeds this
 * shopper's own markers, so the device's is kept when given. Returns the full list.
 */
export async function PUT(req: Request, { params }: { params: { storeId: string } }) {
  try {
    const auth = await requireShopper(req, params.storeId);
    if ("error" in auth) return auth.error;
    const items = parseItems(await req.json().catch(() => null));
    if (!items) return jsonError(`Send { items: [...] } with at most ${MAX_SAVED} items`, 400);

    const room = MAX_SAVED - (await savedCount(params.storeId, auth.userId));
    if (items.length > 0 && room > 0) {
      const live = new Map((await liveProducts(params.storeId, items.map((i) => i.productId))).map((p) => [p.id, p]));
      const data = items
        .filter((i) => live.has(i.productId))
        .sort((a, b) => (b.savedAt?.getTime() ?? 0) - (a.savedAt?.getTime() ?? 0))
        .slice(0, room)
        .map((i) => {
          const now = snapshotOf(live.get(i.productId)!);
          return {
            storeId: params.storeId,
            userId: auth.userId,
            productId: i.productId,
            price: i.price ?? now.price,
            wasSold: i.sold ?? now.wasSold,
            ...(i.savedAt ? { createdAt: i.savedAt } : {}),
          };
        });
      if (data.length) await prismadb.savedItem.createMany({ data, skipDuplicates: true });
    }
    return jsonOk(await listSaved(params.storeId, auth.userId));
  } catch (error) {
    console.error("[ME_SAVED_PUT]", error);
    return jsonError("Could not save your items", 500);
  }
}
