import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs";

import prismadb from "@/lib/prismadb";
import { POLICIES, contactAndPoliciesSchema } from "@/lib/policies";
import { refreshStorefront } from "@/lib/storefront-refresh";

/** Save contact details and Help pages. Owner only. */
export async function PATCH(req: Request, { params }: { params: { storeId: string } }) {
  try {
    const { userId } = auth();
    if (!userId) {
      return NextResponse.json({ message: "Sign in to change these details" }, { status: 403 });
    }

    const parsed = contactAndPoliciesSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      return NextResponse.json({ message: issue?.message ?? "Check the details" }, { status: 400 });
    }

    const store = await prismadb.store.findFirst({ where: { id: params.storeId, userId } });
    if (!store) {
      return NextResponse.json({ message: "Store not found" }, { status: 404 });
    }

    // The pages' "Updated" date moves only when a page's text changes.
    const textChanged = POLICIES.some((p) => store[p.field] !== parsed.data[p.field]);
    await prismadb.store.update({
      where: { id: store.id },
      data: { ...parsed.data, ...(textChanged ? { policiesUpdatedAt: new Date() } : {}) },
    });

    await refreshStorefront(params.storeId, ["storefront"]);
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[POLICIES_PATCH]", error);
    return NextResponse.json({ message: "Could not save. Try again." }, { status: 500 });
  }
}
