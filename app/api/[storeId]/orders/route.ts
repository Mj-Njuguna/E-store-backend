import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs";
import * as z from "zod";

import prismadb from "@/lib/prismadb";
import { PENDING_TIMEOUT_MS, orderOutcome } from "@/lib/order-metrics";

const bodySchema = z.object({ ids: z.array(z.string().min(1)).min(1).max(500) });

/**
 * Delete orders that never got paid (owner only). Paid orders are kept as
 * records, and anything younger than the payment timeout is kept too:
 * M-Pesa can confirm a payment after reporting it failed, and that payment
 * must still find its order. Returns how many were deleted and kept.
 */
export async function DELETE(req: Request, { params }: { params: { storeId: string } }) {
  try {
    const { userId } = auth();
    if (!userId) return NextResponse.json({ message: "Sign in again" }, { status: 403 });
    const parsed = bodySchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ message: "Choose the orders to delete" }, { status: 400 });

    const store = await prismadb.store.findFirst({ where: { id: params.storeId, userId }, select: { id: true } });
    if (!store) return NextResponse.json({ message: "Store not found" }, { status: 404 });

    const orders = await prismadb.order.findMany({
      where: { id: { in: parsed.data.ids }, storeId: store.id },
      include: { orderItems: { include: { product: { select: { id: true, name: true, price: true } } } } },
    });
    const now = Date.now();
    const deletable = orders
      .filter((o) => {
        const outcome = orderOutcome(o, now);
        return (outcome === "failed" || outcome === "not_completed") && now - o.createdAt.getTime() >= PENDING_TIMEOUT_MS;
      })
      .map((o) => o.id);

    if (deletable.length) {
      await prismadb.$transaction([
        prismadb.orderItem.deleteMany({ where: { orderId: { in: deletable } } }),
        prismadb.order.deleteMany({ where: { id: { in: deletable }, storeId: store.id, isPaid: false, paymentStatus: { not: "completed" } } }),
      ]);
    }
    return NextResponse.json({ deleted: deletable.length, kept: parsed.data.ids.length - deletable.length });
  } catch (error) {
    console.error("[ORDERS_DELETE]", error);
    return NextResponse.json({ message: "Could not delete" }, { status: 500 });
  }
}
