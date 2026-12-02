import prismadb from "@/lib/prismadb";
import { corsPreflight, jsonError, jsonOk } from "@/lib/api-response";
import { requireShopper } from "@/lib/shopper-orders";
import { MAX_SAVED, isId, liveProducts, savedCount, snapshotOf } from "@/lib/saved";

export const dynamic = "force-dynamic";

type Params = { params: { storeId: string; productId: string } };

export async function OPTIONS() {
  return corsPreflight();
}

/** Save one product for the signed-in shopper. Saving twice is fine. */
export async function PUT(req: Request, { params }: Params) {
  try {
    const auth = await requireShopper(req, params.storeId);
    if ("error" in auth) return auth.error;
    if (!isId(params.productId)) return jsonError("Product not found", 404);

    const where = { storeId_userId_productId: { storeId: params.storeId, userId: auth.userId, productId: params.productId } };
    if (await prismadb.savedItem.findUnique({ where, select: { id: true } })) return jsonOk({ saved: true });

    const [product] = await liveProducts(params.storeId, [params.productId]);
    if (!product) return jsonError("Product not found", 404);
    if ((await savedCount(params.storeId, auth.userId)) >= MAX_SAVED) {
      return jsonError(`You can keep up to ${MAX_SAVED} saved. Remove some to save more.`, 409, "limit");
    }

    const snap = snapshotOf(product);
    await prismadb.savedItem.upsert({
      where,
      create: { storeId: params.storeId, userId: auth.userId, productId: params.productId, price: snap.price, wasSold: snap.wasSold },
      update: {},
    });
    return jsonOk({ saved: true });
  } catch (error) {
    console.error("[ME_SAVED_ITEM_PUT]", error);
    return jsonError("Could not save it", 500);
  }
}

/** Remove one product from the signed-in shopper's saved list. */
export async function DELETE(req: Request, { params }: Params) {
  try {
    const auth = await requireShopper(req, params.storeId);
    if ("error" in auth) return auth.error;
    if (!isId(params.productId)) return jsonOk({ saved: false });
    await prismadb.savedItem.deleteMany({ where: { storeId: params.storeId, userId: auth.userId, productId: params.productId } });
    return jsonOk({ saved: false });
  } catch (error) {
    console.error("[ME_SAVED_ITEM_DELETE]", error);
    return jsonError("Could not remove it", 500);
  }
}
