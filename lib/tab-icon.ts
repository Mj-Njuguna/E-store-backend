import type { Store } from "@prisma/client";

import { toStorefront } from "@/lib/storefront-settings";

/**
 * The shop's browser-tab icon, the same one the storefront shows: the uploaded
 * icon, else the square cut from the uploaded symbol or image, else the icon the
 * storefront draws from the logo (GET <storefront>/api/brand-icon/<storeId>?v=<key>).
 *
 * `v` names what the drawn icon is made of, so a logo or accent change gives a
 * new address and browsers fetch it again. Keep iconLetters and brandIconKey in
 * sync with the storefront's lib/brand-icon.js.
 */
type Storefront = ReturnType<typeof toStorefront>;

const iconLetters = (s: Storefront) =>
  (s.logo.style === "monogram" ? s.logo.monogram : s.name.trim()[0] ?? "E").toUpperCase();

const brandIconKey = (s: Storefront) =>
  [s.logo.style, iconLetters(s), s.template.theme.colors.accent.replace("#", "").toUpperCase()].join("-");

/** @param storefrontBase The storefront's address (storefrontBase()); without it, the drawn icon can't be linked. */
export const tabIconUrl = (store: Store, storefrontBase: string) => {
  const s = toStorefront(store);
  if (s.faviconUrl) return s.faviconUrl;
  if (s.logo.iconUrl) return s.logo.iconUrl;
  if (!storefrontBase) return "";
  return `${storefrontBase}/api/brand-icon/${store.id}?v=${encodeURIComponent(brandIconKey(s))}`;
};
