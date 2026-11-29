/**
 * Who a pair is for. "unisex" pairs are listed under both Male and Female.
 */
export const GENDERS = ["male", "female", "kids", "unisex"] as const;
export type Gender = (typeof GENDERS)[number];

export const GENDER_LABELS: Record<Gender, string> = {
  male: "Male",
  female: "Female",
  kids: "Kids",
  unisex: "Unisex (Male and Female)",
};

/** Short labels for tables. */
export const GENDER_SHORT: Record<Gender, string> = {
  male: "Male",
  female: "Female",
  kids: "Kids",
  unisex: "Unisex",
};

/** Storefront filter values, in menu order. */
export const SHOP_GENDERS = ["male", "female", "kids"] as const;
export type ShopGender = (typeof SHOP_GENDERS)[number];

export const isGender = (value: unknown): value is Gender =>
  typeof value === "string" && (GENDERS as readonly string[]).includes(value);

export const isShopGender = (value: unknown): value is ShopGender =>
  typeof value === "string" && (SHOP_GENDERS as readonly string[]).includes(value);

/** Does a pair of `gender` show under the storefront filter `filter`? */
export const matchesGender = (gender: string, filter: ShopGender) =>
  gender === filter || (gender === "unisex" && filter !== "kids");
