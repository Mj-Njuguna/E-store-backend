import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs";

import prismadb from "@/lib/prismadb";
import { deliveryOptionsSchema } from "@/lib/delivery";
import { refreshStorefront } from "@/lib/storefront-refresh";

/** Save the store's delivery options (owner only). */
export async function PATCH(req: Request, { params }: { params: { storeId: string } }) {
  try {
    const { userId } = auth();
    if (!userId) return NextResponse.json({ message: "Sign in again" }, { status: 403 });
    const body = await req.json().catch(() => null);
    const parsed = deliveryOptionsSchema.safeParse(body?.options);
    if (!parsed.success) return NextResponse.json({ message: parsed.error.issues[0]?.message ?? "Check the options" }, { status: 400 });
    const result = await prismadb.store.updateMany({
      where: { id: params.storeId, userId },
      data: { deliveryOptions: JSON.stringify(parsed.data) },
    });
    if (result.count === 0) return NextResponse.json({ message: "Store not found" }, { status: 404 });
    await refreshStorefront(params.storeId, ["storefront"]);
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[DELIVERY_PATCH]", error);
    return NextResponse.json({ message: "Could not save" }, { status: 500 });
  }
}
