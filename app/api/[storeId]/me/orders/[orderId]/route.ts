import { corsPreflight, jsonError, jsonOk } from "@/lib/api-response";
import { loadOrder, requireShopper, toShopperOrder } from "@/lib/shopper-orders";

export const dynamic = "force-dynamic";

export async function OPTIONS() {
  return corsPreflight();
}

/** One of the signed-in shopper's orders (404 for anyone else's). */
export async function GET(req: Request, { params }: { params: { storeId: string; orderId: string } }) {
  try {
    const auth = await requireShopper(req, params.storeId);
    if ("error" in auth) return auth.error;
    const order = await loadOrder(params.storeId, auth.userId, params.orderId);
    if (!order) return jsonError("Order not found", 404);
    return jsonOk(toShopperOrder(order));
  } catch (error) {
    console.error("[ME_ORDER_GET]", error);
    return jsonError("Could not load this order", 500);
  }
}
