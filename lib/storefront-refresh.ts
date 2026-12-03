import prismadb from "@/lib/prismadb";

export type StorefrontTag = "catalog" | "storefront";

/**
 * Where the shop's storefront runs (https origin, no trailing slash): the shop's
 * own address, or the platform shop's (every shop runs on the same storefront
 * deployment). Empty when neither is set.
 */
export const storefrontBase = async (storeId: string, own?: string) => {
  let base = own ?? (await prismadb.store.findUnique({ where: { id: storeId }, select: { storefrontUrl: true } }))?.storefrontUrl ?? "";
  if (!base) {
    const platform = await prismadb.store.findFirst({
      where: { mpesaUsePlatform: true, NOT: { storefrontUrl: "" } },
      select: { storefrontUrl: true },
      orderBy: { createdAt: "asc" },
    });
    base = platform?.storefrontUrl ?? "";
  }
  if (!/^https:\/\//.test(base)) return "";
  try {
    return new URL(base).origin;
  } catch {
    return "";
  }
};

/**
 * Tell the storefront to drop its cached pages after an admin edit, so
 * shoppers see the change now rather than after the 30 to 60 second timed
 * refresh. Calls <storefront>/api/revalidate with the shared
 * REVALIDATE_SECRET. The storefront is the shop's own address, or the
 * platform shop's (every shop runs on the same storefront deployment).
 *
 * Never throws and gives up after 3 seconds: a failed refresh only means the
 * timed refresh applies, so it must not fail the admin's save. Without the
 * secret it does nothing.
 */
export const refreshStorefront = async (storeId: string, tags: StorefrontTag[] = ["catalog"]) => {
  const secret = process.env.REVALIDATE_SECRET ?? "";
  if (secret.length < 32) return false;
  try {
    const base = await storefrontBase(storeId);
    if (!base) return false;
    const res = await fetch(`${base}/api/revalidate`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-revalidate-secret": secret },
      body: JSON.stringify({ tags }),
      cache: "no-store",
      signal: AbortSignal.timeout(3000),
    });
    if (!res.ok) console.warn("[STOREFRONT_REFRESH]", res.status);
    return res.ok;
  } catch (error) {
    console.warn("[STOREFRONT_REFRESH]", error);
    return false;
  }
};
