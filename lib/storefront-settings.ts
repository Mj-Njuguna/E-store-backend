import * as z from "zod";
import { publishedPolicies, toPublicContact } from "@/lib/policies";
import { publicDeliveryOptions } from "@/lib/delivery";
import type { Store } from "@prisma/client";
import { publicTemplate } from "@/lib/templates";
import { parseOverrides, resolveTheme, themeOverridesSchema } from "@/lib/theme";

import {
  IMAGE_STYLES,
  LOGO_FOOTERS,
  LOGO_SIZES,
  LOGO_STYLES,
  initialsOf,
  isLogoStyle,
  logoImageUrl,
} from "@/lib/logo";

/** Home page sections the storefront knows how to render. */
export const HOME_SECTIONS = ["size", "brands", "pay"] as const;
export type HomeSection = (typeof HOME_SECTIONS)[number];

export const HOME_SECTION_LABELS: Record<HomeSection, string> = {
  size: "Shop by size",
  brands: "Shop by brand",
  pay: "Paying with M-Pesa",
};

export const SORTS = ["featured", "newest", "price-asc", "price-desc"] as const;
export type CatalogSort = (typeof SORTS)[number];

export const SORT_LABELS: Record<CatalogSort, string> = {
  featured: "Featured",
  newest: "Newest",
  "price-asc": "Price, low to high",
  "price-desc": "Price, high to low",
};

export const PAGE_SIZES = [8, 12, 16, 24] as const;

export const DEFAULT_HERO_TITLE = "Sneakers in your size.";
export const DEFAULT_HERO_TEXT =
  "Every pair here is one size, one colour. Tap your EU size and the pairs that fit move to the front.";

/** "size,brands,pay" -> ["size","brands","pay"], dropping unknowns and duplicates. */
export const parseSections = (value: string): HomeSection[] => {
  const seen = new Set<HomeSection>();
  for (const part of value.split(",")) {
    const key = part.trim() as HomeSection;
    if ((HOME_SECTIONS as readonly string[]).includes(key)) seen.add(key);
  }
  return Array.from(seen);
};

export const isSort = (value: unknown): value is CatalogSort =>
  typeof value === "string" && (SORTS as readonly string[]).includes(value);

const httpsUrlOrEmpty = z
  .string()
  .trim()
  .max(500)
  .refine((v) => v === "" || /^https:\/\/\S+$/i.test(v), "Use a full https:// address, or leave it empty");

/** The shop's public address: https only, no trailing slash. */
const storefrontUrl = httpsUrlOrEmpty.transform((v) => v.replace(/\/+$/, ""));

/** Validation for PATCH /api/stores/[storeId]. Every field optional: the Settings sections and the Theme page each send their own. */
export const storeSettingsSchema = z.object({
  name: z.string().trim().min(2, "Store name needs at least 2 characters").max(60).optional(),
  themeOverrides: themeOverridesSchema.optional(),
  displayName: z.string().trim().max(60).optional(),
  storefrontUrl: storefrontUrl.optional(),
  logoUrl: httpsUrlOrEmpty.optional(),
  faviconUrl: httpsUrlOrEmpty.optional(),
  logoStyle: z.enum(LOGO_STYLES).optional(),
  logoMonogram: z
    .string()
    .trim()
    .max(3, "Use up to 3 letters")
    .regex(/^[\p{L}\p{N}&]*$/u, "Letters and numbers only")
    .optional(),
  logoSize: z.enum(LOGO_SIZES).optional(),
  logoTrim: z.boolean().optional(),
  logoKnockout: z.boolean().optional(),
  logoFooter: z.enum(LOGO_FOOTERS).optional(),
  logoDarkUrl: httpsUrlOrEmpty.optional(),
  heroTitle: z.string().trim().max(80).optional(),
  heroText: z.string().trim().max(240).optional(),
  homeSections: z.array(z.enum(HOME_SECTIONS)).max(HOME_SECTIONS.length).optional(),
  defaultSort: z.enum(SORTS).optional(),
  pageSize: z
    .number()
    .int()
    .refine((n) => (PAGE_SIZES as readonly number[]).includes(n), "Choose 8, 12, 16 or 24")
    .optional(),
  showSoldOut: z.boolean().optional(),
  maxPerOrder: z.number().int().min(1, "Allow at least 1").max(10, "Up to 10").optional(),
  announcementEnabled: z.boolean().optional(),
  announcementText: z.string().trim().max(120, "Keep the announcement under 120 characters").optional(),
  announcementLink: httpsUrlOrEmpty.optional(),
});

export type StoreSettingsInput = z.infer<typeof storeSettingsSchema>;

/** The Settings page (store, home page, catalog, announcement): each section saves on its own. */
export const settingsFormSchema = storeSettingsSchema
  .pick({
    name: true,
    storefrontUrl: true,
    heroTitle: true,
    heroText: true,
    homeSections: true,
    defaultSort: true,
    pageSize: true,
    showSoldOut: true,
    maxPerOrder: true,
    announcementEnabled: true,
    announcementText: true,
    announcementLink: true,
  })
  .required();

/** The Theme page: shop name, logo and the look. Image styles can't be saved without an image. */
export const themeFormSchema = storeSettingsSchema
  .pick({
    displayName: true,
    logoUrl: true,
    faviconUrl: true,
    logoStyle: true,
    logoMonogram: true,
    logoSize: true,
    logoTrim: true,
    logoKnockout: true,
    logoFooter: true,
    logoDarkUrl: true,
  })
  .required()
  .extend({ themeOverrides: themeOverridesSchema })
  .superRefine((v, ctx) => {
    if (IMAGE_STYLES.includes(v.logoStyle) && !v.logoUrl) {
      ctx.addIssue({ code: "custom", path: ["logoUrl"], message: "Upload a logo for this style, or pick a style drawn from your name" });
    }
    if (v.logoFooter === "custom" && !v.logoDarkUrl) {
      ctx.addIssue({ code: "custom", path: ["logoDarkUrl"], message: "Upload the light version, or choose another footer option" });
    }
  });

type LogoFields = Pick<
  Store,
  "name" | "displayName" | "logoUrl" | "faviconUrl" | "logoStyle" | "logoMonogram" | "logoSize" | "logoTrim" | "logoKnockout" | "logoFooter" | "logoDarkUrl"
>;

/**
 * The logo as the shop renders it: style, letters and ready-to-use image URLs.
 * Falls back to the box label when an image style has no image.
 */
export const toLogo = (store: LogoFields) => {
  const name = store.displayName || store.name;
  const wanted = isLogoStyle(store.logoStyle) ? store.logoStyle : "box";
  const style = IMAGE_STYLES.includes(wanted) && !store.logoUrl ? "box" : wanted;
  const opts = { trim: store.logoTrim, knockout: store.logoKnockout };
  const imageUrl = store.logoUrl ? logoImageUrl(store.logoUrl, opts) : "";
  const footer = store.logoFooter === "custom" && !store.logoDarkUrl ? "same" : store.logoFooter;
  return {
    style,
    size: (LOGO_SIZES as readonly string[]).includes(store.logoSize) ? store.logoSize : "md",
    monogram: store.logoMonogram || initialsOf(name),
    imageUrl,
    footer,
    darkImageUrl: footer === "custom" ? logoImageUrl(store.logoDarkUrl, opts) : "",
    /** Square tab icon from the upload, used when no favicon was uploaded. */
    iconUrl: store.logoUrl && IMAGE_STYLES.includes(style) ? logoImageUrl(store.logoUrl, { ...opts, height: 128, square: true }) : "",
  };
};

/** Public storefront config: only what the shop needs, never userId or internals. */
export const toStorefront = (store: Store) => ({
  name: store.displayName || store.name,
  /** What kind of shop: words, sizes, label style, and its look with the owner's Theme choices applied. */
  template: (() => {
    const t = publicTemplate(store.template);
    return { ...t, theme: resolveTheme(t.theme, parseOverrides(store.themeOverrides)) };
  })(),
  logo: toLogo(store),
  // Kept for storefronts built before `logo` existed.
  logoUrl: store.logoUrl ? toLogo(store).imageUrl : "",
  faviconUrl: store.faviconUrl,
  hero: { title: store.heroTitle, text: store.heroText },
  sections: parseSections(store.homeSections),
  catalog: {
    defaultSort: isSort(store.defaultSort) ? store.defaultSort : "featured",
    pageSize: (PAGE_SIZES as readonly number[]).includes(store.pageSize) ? store.pageSize : 12,
    showSoldOut: store.showSoldOut,
    /** Most pairs of one size a buyer can take in one order. */
    maxPerOrder: store.maxPerOrder,
  },
  contact: toPublicContact(store),
  /** Delivery options at checkout (empty: no delivery step). */
  delivery: publicDeliveryOptions(store.deliveryOptions),
  /** Help pages with text, in menu order. */
  policies: publishedPolicies(store),
  announcement: {
    enabled: store.announcementEnabled && store.announcementText.trim() !== "",
    text: store.announcementText,
    link: store.announcementLink,
  },
});
