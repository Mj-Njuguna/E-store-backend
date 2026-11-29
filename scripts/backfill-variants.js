/**
 * Move products from "one listing = one pair" to sizes with stock.
 *
 *   node scripts/backfill-variants.js            # dry run: prints what would change
 *   node scripts/backfill-variants.js --apply    # writes
 *   node scripts/backfill-variants.js --apply --since=2026-11-29T12:00:00Z
 *
 * For each product without sizes yet:
 *  - creates one size (its old single size) with stock 1, or 0 if it sold;
 *  - a product archived because it sold (a paid order) is un-archived:
 *    it now shows as sold out instead of being hidden;
 *  - links its past order lines to that size and records their size label.
 * --since also catches products sold by an older backend after the first
 * run (it archived them on sale): their size goes to 0 and they un-archive.
 * Safe to run again.
 */
const { PrismaClient } = require("@prisma/client");

const db = new PrismaClient();
const apply = process.argv.includes("--apply");
const sinceArg = process.argv.find((a) => a.startsWith("--since="));
const since = sinceArg ? new Date(sinceArg.slice(8)) : null;

const paid = { order: { OR: [{ isPaid: true }, { paymentStatus: "completed" }] } };

(async () => {
  const products = await db.product.findMany({
    include: {
      size: true,
      variants: true,
      orderItems: { where: paid, include: { order: { select: { createdAt: true } } } },
    },
  });

  const plan = [];
  for (const p of products) {
    const sold = p.orderItems.length > 0;
    if (p.variants.length === 0) {
      if (!p.sizeId) {
        plan.push({ product: p.name, action: "SKIP: no size to move" });
        continue;
      }
      plan.push({
        product: p.name,
        action: `add size EU ${p.size?.value} with stock ${p.isArchived && sold ? 0 : 1}${p.isArchived && sold ? ", un-archive (sold)" : ""}`,
        run: async (tx) => {
          const variant = await tx.variant.create({
            data: { productId: p.id, sizeId: p.sizeId, stock: p.isArchived && sold ? 0 : 1 },
          });
          if (p.isArchived && sold) await tx.product.update({ where: { id: p.id }, data: { isArchived: false } });
          await tx.orderItem.updateMany({
            where: { productId: p.id, variantId: null },
            data: { variantId: variant.id, sizeLabel: p.size ? `EU ${p.size.value}` : "" },
          });
        },
      });
    } else if (since && p.isArchived && p.orderItems.some((i) => i.order.createdAt >= since)) {
      plan.push({
        product: p.name,
        action: "sold by the older backend since the move: size(s) to 0, un-archive",
        run: async (tx) => {
          const soldVariantIds = p.orderItems.map((i) => i.variantId).filter(Boolean);
          await tx.variant.updateMany({
            where: soldVariantIds.length ? { id: { in: soldVariantIds } } : { productId: p.id },
            data: { stock: 0 },
          });
          await tx.product.update({ where: { id: p.id }, data: { isArchived: false } });
        },
      });
    }
  }

  for (const step of plan) console.log(`${apply && step.run ? "APPLY" : "PLAN "}  ${step.product}: ${step.action}`);
  if (plan.length === 0) console.log("Nothing to change.");

  if (apply) {
    for (const step of plan) {
      if (step.run) await db.$transaction((tx) => step.run(tx));
    }
    console.log(`Done: ${plan.filter((s) => s.run).length} products updated.`);
  } else {
    console.log("Dry run. Add --apply to write.");
  }
})()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
