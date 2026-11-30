import prismadb from "@/lib/prismadb";

/**
 * The Clerk issuer a shop's shopper tokens must come from. A shop that hasn't
 * set its own uses the platform shop's (the one on the platform's own M-Pesa):
 * every shop is served by the same storefront and its Clerk instance, so that
 * issuer is the right one. Empty only when no shop has an issuer at all.
 */
export const shopperIssuerFor = async (store: { shopperAuthIssuer: string }) => {
  if (store.shopperAuthIssuer) return store.shopperAuthIssuer;
  const platform = await prismadb.store.findFirst({
    where: { mpesaUsePlatform: true, NOT: { shopperAuthIssuer: "" } },
    select: { shopperAuthIssuer: true },
    orderBy: { createdAt: "asc" },
  });
  return platform?.shopperAuthIssuer ?? "";
};

/**
 * Limits on M-Pesa prompts, counted from orders (each checkout makes one):
 * a phone gets at most PHONE_MAX prompts across all shops, and a shopper at
 * most SHOPPER_MAX in one shop, within WINDOW_MINUTES. Stops anyone using
 * checkout to flood a number with PIN prompts.
 */
export const PROMPT_LIMITS = { WINDOW_MINUTES: 10, PHONE_MAX: 4, SHOPPER_MAX: 6 } as const;

export const promptLimitHit = async (storeId: string, phone: string, userId: string) => {
  const since = new Date(Date.now() - PROMPT_LIMITS.WINDOW_MINUTES * 60 * 1000);
  if (!phone || !userId) return false;
  const [byPhone, byShopper] = await Promise.all([
    prismadb.order.count({ where: { phone, createdAt: { gt: since } } }),
    prismadb.order.count({ where: { storeId, userId, createdAt: { gt: since } } }),
  ]);
  return byPhone >= PROMPT_LIMITS.PHONE_MAX || byShopper >= PROMPT_LIMITS.SHOPPER_MAX;
};
