import prismadb from "@/lib/prismadb";
import { corsPreflight, jsonError, jsonOk } from "@/lib/api-response";
import { POLICIES, isPolicySlug } from "@/lib/policies";

export const dynamic = "force-dynamic";

export async function OPTIONS() {
  return corsPreflight();
}

/** One Help page: { slug, title, body, updatedAt }. 404 when the store hasn't written it. */
export async function GET(_req: Request, { params }: { params: { storeId: string; slug: string } }) {
  try {
    if (!isPolicySlug(params.slug)) return jsonError("Page not found", 404);
    const store = await prismadb.store.findUnique({ where: { id: params.storeId } });
    if (!store) return jsonError("Store not found", 404);
    const policy = POLICIES.find((p) => p.slug === params.slug)!;
    const body = store[policy.field].trim();
    if (!body) return jsonError("Page not found", 404);
    return jsonOk({ slug: policy.slug, title: policy.title, body, updatedAt: store.policiesUpdatedAt });
  } catch (error) {
    console.error("[POLICY_GET]", error);
    return jsonError("Could not load this page", 500);
  }
}
