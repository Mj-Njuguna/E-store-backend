import prismadb from "@/lib/prismadb";

/** Addresses that would clash with platform pages or look official. */
const RESERVED = new Set(["www", "admin", "api", "app", "platform", "shop", "shops", "store", "stores", "mail", "help", "support", "static", "cdn"]);

/** "Kicks by Joy!" -> "kicks-by-joy": lowercase letters, digits and single hyphens, 3 to 40 long. */
export const slugify = (text: string) =>
  text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);

export const isValidSlug = (slug: string) => /^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])$/.test(slug) && !slug.includes("--") && !RESERVED.has(slug);

/** A free address based on `text` ("kicks", then "kicks-2", ...). */
export const uniqueSlug = async (text: string) => {
  let base = slugify(text);
  if (base.length < 3 || RESERVED.has(base)) base = `${base || "shop"}-shop`.replace(/^-/, "");
  for (let i = 1; i < 500; i++) {
    const candidate = i === 1 ? base : `${base}-${i}`;
    const taken = await prismadb.store.findUnique({ where: { slug: candidate }, select: { id: true } });
    if (!taken) return candidate;
  }
  return `${base}-${Date.now().toString(36)}`;
};
