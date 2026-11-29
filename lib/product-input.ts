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
