import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs";

import prismadb from "@/lib/prismadb";
import { removeUnusedUploads } from "@/lib/cloudinary-cleanup";

/**
 * The trash button on an upload: remove that file from Cloudinary if nothing
 * saved uses it (an upload that was never saved). A file that is still saved
 * on a billboard, product or logo is kept; it goes when that record is saved
 * without it. Owner only.
 */
export async function POST(req: Request, { params }: { params: { storeId: string } }) {
  try {
    const { userId } = auth();
    if (!userId) return NextResponse.json({ message: "Sign in again" }, { status: 403 });
    const store = await prismadb.store.findFirst({ where: { id: params.storeId, userId }, select: { id: true } });
    if (!store) return NextResponse.json({ message: "Store not found" }, { status: 404 });
    const body = await req.json().catch(() => null);
    const url = typeof body?.url === "string" ? body.url : "";
    if (!/^https:\/\/res\.cloudinary\.com\//.test(url) || url.length > 500) {
      return NextResponse.json({ message: "Give the file's Cloudinary address" }, { status: 400 });
    }
    const removed = await removeUnusedUploads([url]);
    return NextResponse.json({ removed });
  } catch (error) {
    console.error("[UPLOAD_DISCARD]", error);
    return NextResponse.json({ removed: 0 });
  }
}
