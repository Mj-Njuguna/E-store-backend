import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs";

import prismadb from "@/lib/prismadb";
import { storeSettingsSchema } from "@/lib/storefront-settings";
import { refreshStorefront } from "@/lib/storefront-refresh";

/** Update store name and storefront settings. Owner only. */
export async function PATCH(
  req: Request,
  { params }: { params: { storeId: string } }
) {
  try {
    const { userId } = auth();

    if (!userId) {
      return NextResponse.json({ message: "Sign in to change store settings" }, { status: 403 });
    }

    if (!params.storeId) {
      return NextResponse.json({ message: "Store id is required" }, { status: 400 });
    }

    const body = await req.json().catch(() => null);
    const parsed = storeSettingsSchema.safeParse(body);

    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      return NextResponse.json(
        { message: `${issue.path.join(".") || "Settings"}: ${issue.message}` },
        { status: 400 }
      );
    }

    const { homeSections, themeOverrides, ...rest } = parsed.data;

    const result = await prismadb.store.updateMany({
      where: { id: params.storeId, userId },
      data: {
        ...rest,
        ...(homeSections ? { homeSections: homeSections.join(",") } : {}),
        // An empty object means "back to the template's look".
        ...(themeOverrides ? { themeOverrides: Object.keys(themeOverrides).length ? JSON.stringify(themeOverrides) : "" } : {}),
      },
    });

    if (result.count === 0) {
      return NextResponse.json({ message: "Store not found" }, { status: 404 });
    }

    await refreshStorefront(params.storeId, ["storefront", "catalog"]);
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('[STORE_PATCH]', error);
    return NextResponse.json({ message: "Could not save settings" }, { status: 500 });
  }
};


export async function DELETE(
  req: Request,
  { params }: { params: { storeId: string } }
) {
  try {
    const { userId } = auth();

    if (!userId) {
      return new NextResponse("Unauthenticated", { status: 403 });
    }

    if (!params.storeId) {
      return new NextResponse("Store id is required", { status: 400 });
    }

    const store = await prismadb.store.deleteMany({
      where: {
        id: params.storeId,
        userId
      }
    });

    return NextResponse.json(store);
  } catch (error) {
    console.error('[STORE_DELETE]', error);
    return new NextResponse("Internal error", { status: 500 });
  }
};
