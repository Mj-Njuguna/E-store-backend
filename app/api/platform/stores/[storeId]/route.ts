import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs";
import * as z from "zod";

import prismadb from "@/lib/prismadb";
import { isPlatformAdmin } from "@/lib/platform";
import { refreshStorefront } from "@/lib/storefront-refresh";

const bodySchema = z.object({
  action: z.enum(["approve", "suspend", "reinstate"]),
  note: z.string().trim().max(500).default(""),
});

/** Approve, suspend or reinstate a shop (platform admins only). */
export async function PATCH(req: Request, { params }: { params: { storeId: string } }) {
  try {
    const { userId } = auth();
    if (!(await isPlatformAdmin(userId))) return NextResponse.json({ message: "Not allowed" }, { status: 403 });
    const parsed = bodySchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ message: "Choose an action" }, { status: 400 });
    const { action, note } = parsed.data;
    if (action === "suspend" && !note) return NextResponse.json({ message: "Say why, so the vendor knows what to fix" }, { status: 400 });

    const store = await prismadb.store.findUnique({ where: { id: params.storeId } });
    if (!store) return NextResponse.json({ message: "Shop not found" }, { status: 404 });
    const allowed = { approve: ["pending"], suspend: ["live", "pending"], reinstate: ["suspended"] }[action];
    if (!allowed.includes(store.status)) return NextResponse.json({ message: `A ${store.status} shop can't be ${action}d` }, { status: 409 });

    await prismadb.store.update({
      where: { id: store.id },
      data: { status: action === "suspend" ? "suspended" : "live", reviewedAt: new Date(), reviewNote: note },
    });
    await refreshStorefront(params.storeId, ["storefront", "catalog"]);
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[PLATFORM_STORE_PATCH]", error);
    return NextResponse.json({ message: "Could not update the shop" }, { status: 500 });
  }
}
