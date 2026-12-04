import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs";
import * as z from "zod";

import prismadb from "@/lib/prismadb";
import { removeUnusedUploads } from "@/lib/cloudinary-cleanup";
import { isPlatformAdmin } from "@/lib/platform";
import { refreshStorefront } from "@/lib/storefront-refresh";

const bodySchema = z.object({
  action: z.enum(["approve", "suspend", "reinstate"]),
  note: z.string().trim().max(500).default(""),
});

/** Approve, suspend or reinstate a shop (platform admins only). DELETE below removes a suspended one. */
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

/**
 * Permanently delete a suspended shop (platform admins only): the shop and
 * everything in it (orders and their payment records, products, brands,
 * sizes, colours, billboards, saved items), then its uploads in Cloudinary
 * that nothing else uses. The owner's account is kept. `?confirm=` must repeat
 * the shop's name, so a mistyped click can't delete one. (A query, not a body:
 * Next 13.4 rejects DELETE requests with a body when middleware runs.)
 */
export async function DELETE(req: Request, { params }: { params: { storeId: string } }) {
  try {
    const { userId } = auth();
    if (!(await isPlatformAdmin(userId))) return NextResponse.json({ message: "Not allowed" }, { status: 403 });

    const store = await prismadb.store.findUnique({ where: { id: params.storeId } });
    if (!store) return NextResponse.json({ message: "Shop not found" }, { status: 404 });
    if (store.status !== "suspended") {
      return NextResponse.json({ message: "Only a suspended shop can be deleted. Suspend it first." }, { status: 409 });
    }
    const name = store.displayName || store.name;
    const confirm = (new URL(req.url).searchParams.get("confirm") ?? "").trim().slice(0, 200);
    if (confirm.toLowerCase() !== name.trim().toLowerCase()) {
      return NextResponse.json({ message: `Type the shop's name, ${name}, to confirm` }, { status: 400 });
    }

    // Uploads to clear afterwards (only those nothing else still uses).
    const [billboards, images] = await Promise.all([
      prismadb.billboard.findMany({ where: { storeId: store.id }, select: { imageUrl: true, videoUrl: true, mobileImageUrl: true } }),
      prismadb.image.findMany({ where: { product: { storeId: store.id } }, select: { url: true } }),
    ]);
    const uploads = [
      store.logoUrl,
      store.faviconUrl,
      store.logoDarkUrl,
      ...billboards.flatMap((b) => [b.imageUrl, b.videoUrl, b.mobileImageUrl]),
      ...images.map((i) => i.url),
    ];

    // relationMode "prisma": no foreign keys in the database, so children go
    // first, in one transaction (all or nothing).
    const byStore = { storeId: store.id };
    const byProduct = { product: byStore };
    const [orderItems, orders] = await prismadb.$transaction([
      prismadb.orderItem.deleteMany({ where: { order: byStore } }),
      prismadb.order.deleteMany({ where: byStore }),
      prismadb.savedItem.deleteMany({ where: byStore }),
      prismadb.image.deleteMany({ where: byProduct }),
      prismadb.variant.deleteMany({ where: byProduct }),
      prismadb.product.deleteMany({ where: byStore }),
      prismadb.category.deleteMany({ where: byStore }),
      prismadb.billboard.deleteMany({ where: byStore }),
      prismadb.size.deleteMany({ where: byStore }),
      prismadb.color.deleteMany({ where: byStore }),
      prismadb.store.delete({ where: { id: store.id } }),
    ]);
    console.info("[PLATFORM_STORE_DELETE]", { storeId: store.id, name, by: userId, orders: orders.count, orderItems: orderItems.count });

    await refreshStorefront(store.id, ["storefront", "catalog"]);
    const removedUploads = await removeUnusedUploads(uploads);
    return NextResponse.json({ ok: true, removedUploads });
  } catch (error) {
    console.error("[PLATFORM_STORE_DELETE]", error);
    return NextResponse.json({ message: "Could not delete the shop" }, { status: 500 });
  }
}
