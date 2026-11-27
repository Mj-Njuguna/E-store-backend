import * as z from "zod";
import type { Store } from "@prisma/client";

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

/** Validation for PATCH /api/stores/[storeId]. All fields optional except name. */
export const storeSettingsSchema = z.object({
  name: z.string().trim().min(2, "Store name needs at least 2 characters").max(60),
  displayName: z.string().trim().max(60).optional(),
  logoUrl: httpsUrlOrEmpty.optional(),
  faviconUrl: httpsUrlOrEmpty.optional(),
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
  announcementEnabled: z.boolean().optional(),
  announcementText: z.string().trim().max(120, "Keep the announcement under 120 characters").optional(),
  announcementLink: httpsUrlOrEmpty.optional(),
});

export type StoreSettingsInput = z.infer<typeof storeSettingsSchema>;

/** Public storefront config: only what the shop needs, never userId or internals. */
export const toStorefront = (store: Store) => ({
  name: store.displayName || store.name,
  logoUrl: store.logoUrl,
  faviconUrl: store.faviconUrl,
  hero: { title: store.heroTitle, text: store.heroText },
  sections: parseSections(store.homeSections),
  catalog: {
    defaultSort: isSort(store.defaultSort) ? store.defaultSort : "featured",
    pageSize: (PAGE_SIZES as readonly number[]).includes(store.pageSize) ? store.pageSize : 12,
    showSoldOut: store.showSoldOut,
  },
  announcement: {
    enabled: store.announcementEnabled && store.announcementText.trim() !== "",
    text: store.announcementText,
    link: store.announcementLink,
  },
});
