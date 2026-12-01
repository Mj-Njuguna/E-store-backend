import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs";
import * as z from "zod";

import prismadb from "@/lib/prismadb";
import { isPlatformAdmin } from "@/lib/platform";

const bodySchema = z.object({ multiShop: z.boolean() });

/** Allow or stop one user opening more than one shop (platform admins only). */
export async function PATCH(req: Request, { params }: { params: { userId: string } }) {
  try {
    const { userId } = auth();
    if (!(await isPlatformAdmin(userId))) return NextResponse.json({ message: "Not allowed" }, { status: 403 });
    const parsed = bodySchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ message: "Say on or off" }, { status: 400 });
    // Only users who own a shop can be given this.
    const owns = await prismadb.store.findFirst({ where: { userId: params.userId }, select: { id: true } });
    if (!owns) return NextResponse.json({ message: "That user has no shop" }, { status: 404 });
    await prismadb.vendor.upsert({
      where: { userId: params.userId },
      create: { userId: params.userId, multiShop: parsed.data.multiShop },
      update: { multiShop: parsed.data.multiShop },
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[PLATFORM_VENDOR_PATCH]", error);
    return NextResponse.json({ message: "Could not update" }, { status: 500 });
  }
}
