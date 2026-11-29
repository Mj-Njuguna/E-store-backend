import prismadb from "@/lib/prismadb";
import { corsPreflight, jsonError, jsonOk } from "@/lib/api-response";
import { orderInclude, requireShopper, toShopperOrder } from "@/lib/shopper-orders";

export const dynamic = "force-dynamic";

export async function OPTIONS() {
  return corsPreflight();
}

/** The signed-in shopper's orders, newest first: paid ones, and any payment still open. */
export async function GET(req: Request, { params }: { params: { storeId: string } }) {
  try {
    const auth = await requireShopper(req, params.storeId);
    if ("error" in auth) return auth.error;
    const orders = await prismadb.order.findMany({
      where: {
        storeId: params.storeId,
        userId: auth.userId,
        OR: [{ isPaid: true }, { paymentStatus: "completed" }, { paymentStatus: "pending", createdAt: { gt: new Date(Date.now() - 15 * 60 * 1000) } }],
      },
      include: orderInclude,
      orderBy: { createdAt: "desc" },
      take: 50,
    });
    return jsonOk(orders.map(toShopperOrder));
  } catch (error) {
    console.error("[ME_ORDERS_GET]", error);
    return jsonError("Could not load your orders", 500);
  }
}
