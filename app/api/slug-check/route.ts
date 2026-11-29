import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs";

import prismadb from "@/lib/prismadb";
import { isValidSlug } from "@/lib/shop-address";

/** Is this shop address free? (signed-in vendors; their own store's current address counts as free) */
export async function GET(req: Request) {
  const { userId } = auth();
  if (!userId) return NextResponse.json({ message: "Sign in again" }, { status: 403 });
  const sp = new URL(req.url).searchParams;
  const slug = (sp.get("slug") ?? "").trim().toLowerCase();
  const storeId = sp.get("storeId") ?? "";
  if (!isValidSlug(slug)) {
    return NextResponse.json({ available: false, reason: "Use 3 to 40 lowercase letters, numbers and single hyphens." });
  }
  const taken = await prismadb.store.findUnique({ where: { slug }, select: { id: true } });
  const available = !taken || taken.id === storeId;
  return NextResponse.json({ available, reason: available ? "" : "Another shop has this address." });
}
