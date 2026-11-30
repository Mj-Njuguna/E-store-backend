import * as z from "zod";
import type { Prisma } from "@prisma/client";

import prismadb from "@/lib/prismadb";

/** One row of the size table: a size, how many are in stock, optional own price. */
export const variantInputSchema = z.object({
  sizeId: z.string().min(1, "Choose a size"),
  stock: z.coerce.number().int("Use a whole number").min(0, "Stock can't be negative").max(9999),
  /** Empty or null = the product's price. */
  price: z
    .union([z.literal(""), z.null(), z.coerce.number().positive("Price must be above 0")])
    .optional()
    .transform((v) => (v === "" || v === null || v === undefined ? null : v)),
});

export const variantsInputSchema = z
  .array(variantInputSchema)
  .min(1, "Add at least one size")
  .max(60)
  .superRefine((rows, ctx) => {
    const seen = new Set<string>();
    rows.forEach((row, i) => {
      if (seen.has(row.sizeId)) {
        ctx.addIssue({ code: "custom", path: [i, "sizeId"], message: "This size is already in the table" });
      }
      seen.add(row.sizeId);
    });
  });

export type VariantInput = z.infer<typeof variantsInputSchema>[number];

/** Parse the size table from a request body; returns an error message instead of throwing. */
export const parseVariants = (value: unknown): { ok: true; variants: VariantInput[] } | { ok: false; message: string } => {
  const parsed = variantsInputSchema.safeParse(value);
  if (parsed.success) return { ok: true, variants: parsed.data };
  const issue = parsed.error.issues[0];
  return { ok: false, message: issue?.message ?? "Check the sizes" };
};

/** Every size in the table must belong to this store. */
export const sizesBelongToStore = async (storeId: string, variants: VariantInput[]) => {
  const ids = Array.from(new Set(variants.map((v) => v.sizeId)));
  const count = await prismadb.size.count({ where: { storeId, id: { in: ids } } });
  return count === ids.length;
};

/**
 * Make a product's sizes match the table: update the ones kept, add new ones,
 * delete removed ones (past orders keep their size label). Mirrors the first
 * size into the legacy `Product.sizeId`.
 */
export const syncVariants = async (tx: Prisma.TransactionClient, productId: string, variants: VariantInput[]) => {
  const existing = await tx.variant.findMany({ where: { productId }, select: { id: true, sizeId: true } });
  const keep = new Set(variants.map((v) => v.sizeId));
  const removed = existing.filter((v) => !keep.has(v.sizeId)).map((v) => v.id);
  if (removed.length) await tx.variant.deleteMany({ where: { id: { in: removed } } });

  for (const row of variants) {
    await tx.variant.upsert({
      where: { productId_sizeId: { productId, sizeId: row.sizeId } },
      create: { productId, sizeId: row.sizeId, stock: row.stock, price: row.price },
      update: { stock: row.stock, price: row.price },
    });
  }
  await tx.product.update({ where: { id: productId }, data: { sizeId: variants[0].sizeId } });
};

const isHttpsUrl = (v: unknown): v is string => typeof v === "string" && v.length <= 500 && /^https:\/\/\S+$/i.test(v);

/**
 * The rest of a product's fields, checked before saving: sensible name and
 * price, 1 to 12 https image URLs (only `url` is kept), and a category and
 * colour that belong to this store (never another shop's).
 */
export const checkProductFields = async (
  storeId: string,
  body: { name?: unknown; price?: unknown; images?: unknown; categoryId?: unknown; colorId?: unknown; isFeatured?: unknown; isArchived?: unknown }
): Promise<{ ok: true; images: { url: string }[] } | { ok: false; message: string }> => {
  if (typeof body.name !== "string" || body.name.trim().length < 1 || body.name.length > 120) {
    return { ok: false, message: "Give the product a name of up to 120 characters" };
  }
  const price = Number(body.price);
  if (!Number.isFinite(price) || price <= 0 || price > 10_000_000) {
    return { ok: false, message: "Price must be more than 0 and at most KSh 10,000,000" };
  }
  if (!Array.isArray(body.images) || body.images.length < 1 || body.images.length > 12) {
    return { ok: false, message: "Add 1 to 12 images" };
  }
  const urls = body.images.map((i) => (i && typeof i === "object" ? (i as { url?: unknown }).url : undefined));
  if (!urls.every(isHttpsUrl)) return { ok: false, message: "Every image needs an https address" };
  for (const flag of [body.isFeatured, body.isArchived]) {
    if (flag !== undefined && typeof flag !== "boolean") return { ok: false, message: "Featured and hidden must be true or false" };
  }
  if (typeof body.categoryId !== "string" || typeof body.colorId !== "string") {
    return { ok: false, message: "Choose a category and a colour" };
  }
  const [category, color] = await Promise.all([
    prismadb.category.findFirst({ where: { id: body.categoryId, storeId }, select: { id: true } }),
    prismadb.color.findFirst({ where: { id: body.colorId, storeId }, select: { id: true } }),
  ]);
  if (!category) return { ok: false, message: "That category isn't one of this store's" };
  if (!color) return { ok: false, message: "That colour isn't one of this store's" };
  return { ok: true, images: (urls as string[]).map((url) => ({ url })) };
};
