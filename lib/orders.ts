import prismadb from "@/lib/prismadb";
import { takeStockForOrder } from "@/lib/inventory";
import { refreshStorefront } from "@/lib/storefront-refresh";

/**
 * Mark an M-Pesa order as paid. Safe to call more than once (callback and
 * status-query fallback can both report success). Only call this after Daraja
 * has confirmed the payment: a confirmed payment also overrides an earlier
 * "failed" (e.g. a timeout recorded before the customer finished paying).
 */
export const markOrderPaid = async (
  checkoutRequestId: string,
  details: { phone?: string; receipt?: string } = {}
) => {
  // An empty id would match any order (Prisma drops undefined filters).
  if (!checkoutRequestId) return null;
  const order = await prismadb.order.findFirst({
    where: { checkoutRequestId },
    include: { orderItems: true },
  });

  if (!order || order.paymentStatus === "completed") return order;

  // Lock the order row, flip it to completed and take the stock in one
  // transaction. The callback and the status check can both report success at
  // the same moment; the second waits on the lock, then sees "completed".
  await prismadb.$transaction(
    async (tx) => {
      const rows = await tx.$queryRaw<{ paymentStatus: string }[]>`
        SELECT "paymentStatus" FROM "Order" WHERE "id" = ${order.id} FOR UPDATE`;
      if (rows.length === 0 || rows[0].paymentStatus === "completed") return;

      await tx.order.update({
        where: { id: order.id },
        data: {
          isPaid: true,
          paymentStatus: "completed",
          paymentMessage: "",
          paidAt: new Date(),
          fulfillment: "to_pack",
          ...(details.receipt ? { mpesaReceipt: details.receipt } : {}),
          ...(details.phone ? { phone: details.phone } : {}),
          ...(details.receipt ? { address: details.receipt } : {}), // receipt stored as reference
        },
      });
      // Sold pairs leave the shelf; a size at 0 shows as sold out by itself.
      await takeStockForOrder(order.orderItems, tx);
    },
    { timeout: 15000 }
  );

  // Bought: these products leave the shopper's saved list. Never fails the payment.
  if (order.userId) {
    await prismadb.savedItem
      .deleteMany({ where: { storeId: order.storeId, userId: order.userId, productId: { in: order.orderItems.map((i) => i.productId) } } })
      .catch((error) => console.warn("[SAVED_CLEAR]", error));
  }

  // Stock changed: sold sizes must stop showing as for sale on the storefront.
  await refreshStorefront(order.storeId, ["catalog"]);
  return prismadb.order.findUnique({ where: { id: order.id } });
};

/** Mark an M-Pesa order as failed (cancelled, wrong PIN, insufficient funds...). */
export const markOrderFailed = async (checkoutRequestId: string, message: string) => {
  if (!checkoutRequestId) return null;
  const order = await prismadb.order.findFirst({ where: { checkoutRequestId } });

  if (!order || order.paymentStatus !== "pending") return order;

  return prismadb.order.update({
    where: { id: order.id },
    data: { paymentStatus: "failed", paymentMessage: message },
  });
};
