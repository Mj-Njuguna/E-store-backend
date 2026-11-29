/** "Kicks by Joy!" -> "kicks-by-joy" (browser-safe copy of the server rule in lib/shop-address.ts). */
export const slugify = (text: string) =>
  text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
