import * as z from "zod";

import prismadb from "@/lib/prismadb";
import { isValidSlug } from "@/lib/shop-address";
import { toKenyanMsisdn } from "@/lib/policies";
import { hasOwnMpesa, mpesaSelect } from "@/lib/mpesa-config";
import { TEMPLATE_IDS } from "@/lib/templates";

/** Whether this signed-in user runs the platform (approves and suspends shops). */
export const isPlatformAdmin = async (userId: string | null | undefined) =>
  Boolean(userId && (await prismadb.platformAdmin.findUnique({ where: { userId } })));

export type ShopStatus = "pending" | "live" | "suspended";

/**
 * Who may open a shop. Everyone may open their first. More than one only when
 * a platform admin has switched on "Can open more shops" for that user
 * (Vendor.multiShop), and only once every shop they have is live: no
 * stacking up pending applications, no new shop while one is suspended.
 * Platform admins aren't limited.
 */
export const canAddShop = (statuses: string[], platformAdmin: boolean, multiShop = false) =>
  platformAdmin || statuses.length === 0 || (multiShop && statuses.every((s) => s === "live"));

/** Whether a platform admin has allowed this user more than one shop. */
export const allowsMultiShop = async (userId: string) =>
  Boolean((await prismadb.vendor.findUnique({ where: { userId }, select: { multiShop: true } }))?.multiShop);

export const cannotAddShopMessage = (statuses: string[], multiShop: boolean) =>
  !multiShop
    ? "Opening more than one shop needs the platform's permission. Contact the platform to ask."
    : "You can open another shop once your current shops are approved.";

/** The vendor's "Set up your shop" form. `submit` sends it for approval. */
export const onboardingSchema = z.object({
  displayName: z.string().trim().min(2, "Name your shop").max(60),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .refine(isValidSlug, "Use 3 to 40 lowercase letters, numbers and single hyphens"),
  contactWhatsapp: z.string().trim().refine((v) => toKenyanMsisdn(v) !== null, "Use a Kenyan number like 0712 345 678"),
  contactLocation: z.string().trim().min(2, "Where are you based?").max(80),
  template: z.enum(TEMPLATE_IDS),
  about: z.string().trim().min(20, "Tell us a little more (at least 20 characters)").max(600),
  submit: z.boolean().default(false),
});

export type OnboardingInput = z.infer<typeof onboardingSchema>;

/** What's still missing before a shop can be approved (shown to vendor and platform). */
export const readiness = async (storeId: string) => {
  const [products, categories, store] = await Promise.all([
    prismadb.product.count({ where: { storeId, isArchived: false } }),
    prismadb.category.count({ where: { storeId } }),
    prismadb.store.findUnique({ where: { id: storeId }, select: mpesaSelect }),
  ]);
  // M-Pesa is shown as a step but doesn't block approval: checkout refuses until it's connected.
  const mpesa = Boolean(store && (hasOwnMpesa(store) || store.mpesaUsePlatform));
  return { products, categories, mpesa, ready: products > 0 && categories > 0 };
};
