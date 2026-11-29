import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs";
import * as z from "zod";

import prismadb from "@/lib/prismadb";
import { courierOf, nextStep } from "@/lib/delivery";

const bodySchema = z.object({
  status: z.enum(["dispatched", "ready", "delivered", "collected"]),
  trackingCode: z.string().trim().max(80).optional(),
  trackingUrl: z
    .string()
    .trim()
    .max(300)
    .refine((v) => v === "" || /^https:\/\/\S+$/i.test(v), "Use a full https:// tracking link")
    .optional(),
});

/** Move a paid order to its next step (owner only). Only the courier's next step is allowed. */
export async function PATCH(req: Request, { params }: { params: { storeId: string; orderId: string } }) {
  try {
    const { userId } = auth();
    if (!userId) return NextResponse.json({ message: "Sign in again" }, { status: 403 });
    const parsed = bodySchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ message: parsed.error.issues[0]?.message ?? "Check the details" }, { status: 400 });

    const order = await prismadb.order.findFirst({ where: { id: params.orderId, storeId: params.storeId, store: { userId } } });
    if (!order) return NextResponse.json({ message: "Order not found" }, { status: 404 });
    if (!order.fulfillment) return NextResponse.json({ message: "This order isn't paid yet" }, { status: 409 });

    const expected = nextStep(order.courier || "courier", order.fulfillment);
    const { status, trackingCode = "", trackingUrl = "" } = parsed.data;
    if (status !== expected) {
      return NextResponse.json({ message: expected ? `The next step for this order is "${expected}"` : "This order is already complete" }, { status: 409 });
    }
    const courier = courierOf(order.courier || "courier");
    if (status === "dispatched" && courier.tracking && !trackingCode && !trackingUrl) {
      return NextResponse.json({ message: `Enter the ${courier.name} tracking code` }, { status: 400 });
    }

    const now = new Date();
    const updated = await prismadb.order.update({
      where: { id: order.id },
      data: {
        fulfillment: status,
        ...(status === "dispatched" ? { dispatchedAt: now, trackingCode, trackingUrl } : {}),
        ...(status === "ready" ? { readyAt: now } : {}),
        ...(status === "delivered" || status === "collected" ? { completedAt: now } : {}),
      },
    });
    return NextResponse.json({ ok: true, fulfillment: updated.fulfillment });
  } catch (error) {
    console.error("[FULFILLMENT_PATCH]", error);
    return NextResponse.json({ message: "Could not update the order" }, { status: 500 });
  }
}
