import prismadb from "@/lib/prismadb";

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
  const order = await prismadb.order.findFirst({
    where: { checkoutRequestId },
    include: { orderItems: true },
  });

  if (!order || order.paymentStatus === "completed") return order;

  const updated = await prismadb.order.update({
    where: { id: order.id },
    data: {
      isPaid: true,
      paymentStatus: "completed",
      paymentMessage: "",
      ...(details.phone ? { phone: details.phone } : {}),
      ...(details.receipt ? { address: details.receipt } : {}), // receipt stored as reference
    },
  });

  const productIds = order.orderItems.map((item) => item.productId);

  await prismadb.product.updateMany({
    where: { id: { in: productIds } },
    data: { isArchived: true },
  });

  return updated;
};

/** Mark an M-Pesa order as failed (cancelled, wrong PIN, insufficient funds...). */
export const markOrderFailed = async (checkoutRequestId: string, message: string) => {
  const order = await prismadb.order.findFirst({ where: { checkoutRequestId } });

  if (!order || order.paymentStatus !== "pending") return order;

  return prismadb.order.update({
    where: { id: order.id },
    data: { paymentStatus: "failed", paymentMessage: message },
  });
};
