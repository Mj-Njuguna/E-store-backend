import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs";

import prismadb from "@/lib/prismadb";
import { onboardingSchema } from "@/lib/platform";
import { TEMPLATES } from "@/lib/templates";
import { refreshStorefront } from "@/lib/storefront-refresh";

/**
 * Save the "Set up your shop" form (owner only); with `submit`, send it for
 * approval. Vendors can't change their own status, and a live shop's address
 * is fixed (changing it would break its links).
 */
export async function PATCH(req: Request, { params }: { params: { storeId: string } }) {
  try {
    const { userId } = auth();
    if (!userId) return NextResponse.json({ message: "Sign in again" }, { status: 403 });
    const parsed = onboardingSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ message: parsed.error.issues[0]?.message ?? "Check the details" }, { status: 400 });

    const store = await prismadb.store.findFirst({ where: { id: params.storeId, userId } });
    if (!store) return NextResponse.json({ message: "Store not found" }, { status: 404 });

    const { submit, slug, ...rest } = parsed.data;
    if (slug !== store.slug) {
      if (store.status !== "pending") return NextResponse.json({ message: "A live shop's address can't change" }, { status: 409 });
      const taken = await prismadb.store.findUnique({ where: { slug }, select: { id: true } });
      if (taken && taken.id !== store.id) return NextResponse.json({ message: "Another shop has this address" }, { status: 409 });
    }

    await prismadb.store.update({
      where: { id: store.id },
      data: {
        ...rest,
        slug,
        ...(submit && store.status === "pending" ? { appliedAt: new Date(), reviewNote: "" } : {}),
      },
    });
    // A General shop sells most things in one option: give it "One size" so a product can be added straight away.
    if (rest.template === "general" && (await prismadb.size.count({ where: { storeId: store.id } })) === 0) {
      const [first] = TEMPLATES.general.sizes.presets;
      await prismadb.size.create({ data: { storeId: store.id, name: first, value: first } });
    }
    await refreshStorefront(params.storeId, ["storefront", "catalog"]);
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[ONBOARDING_PATCH]", error);
    return NextResponse.json({ message: "Could not save" }, { status: 500 });
  }
}
