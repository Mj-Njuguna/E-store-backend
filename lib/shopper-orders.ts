import prismadb from "@/lib/prismadb";
import { shopperIssuerFor } from "@/lib/checkout-guard";
import { jsonError } from "@/lib/api-response";
import { verifyShopper } from "@/lib/shopper-auth";
import { FULFILLMENT_LABELS, courierOf, type Fulfillment } from "@/lib/delivery";

/**
 * Orders as their shopper sees them. Every route here takes the shopper from
 * a verified sign-in token (never from the request) and only ever returns
 * that shopper's own orders.
 */

/** The verified shopper for this store, or a ready error response. */
export const requireShopper = async (req: Request, storeId: string) => {
  const store = await prismadb.store.findUnique({ where: { id: storeId } });
  if (!store) return { error: jsonError("Store not found", 404) } as const;
  const issuer = await shopperIssuerFor(store);
  if (!issuer) return { error: jsonError("Orders aren't available for this store yet", 401, "auth") } as const;
  const shopper = await verifyShopper(req, issuer);
  if (!shopper.ok) return { error: jsonError(shopper.message, shopper.status, "auth") } as const;
  return { store, userId: shopper.userId } as const;
};

export const orderInclude = {
  orderItems: { include: { product: { include: { images: { take: 1 }, category: true, color: true } } } },
} as const;

type LoadedOrder = NonNullable<Awaited<ReturnType<typeof loadOrder>>>;

export const loadOrder = (storeId: string, userId: string, orderId: string) =>
  prismadb.order.findFirst({ where: { id: orderId, storeId, userId }, include: orderInclude });

/** Short reference shoppers can read out: the last 6 characters of the id. */
export const orderRef = (id: string) => id.replace(/-/g, "").slice(-6).toUpperCase();

const paymentState = (o: { isPaid: boolean; paymentStatus: string }) =>
  o.isPaid || o.paymentStatus === "completed" ? "paid" : o.paymentStatus === "failed" ? "failed" : "pending";

/** Steps the shopper sees, done or not, with when each happened. */
const timeline = (o: LoadedOrder) => {
  const paid = paymentState(o) === "paid";
  const courier = courierOf(o.courier || "courier");
  const at: Partial<Record<Fulfillment | "paid", Date | null>> = {
    paid: o.paidAt ?? (paid ? o.updatedAt : null),
    to_pack: null,
    dispatched: o.dispatchedAt,
    ready: o.readyAt,
    delivered: o.completedAt,
    collected: o.completedAt,
  };
  const order = ["paid", ...courier.steps] as const;
  const reached = (key: string) =>
    key === "paid" ? paid : Boolean(o.fulfillment) && ["to_pack", ...courier.steps].indexOf(o.fulfillment as Fulfillment) >= ["to_pack", ...courier.steps].indexOf(key as Fulfillment);
  return order.map((key) => ({
    key,
    label: key === "paid" ? "Paid" : FULFILLMENT_LABELS[key],
    at: at[key]?.toISOString() ?? null,
    done: reached(key),
  }));
};

/** The order as its shopper sees it. */
export const toShopperOrder = (o: LoadedOrder) => {
  const items = o.orderItems.map((i) => {
    const unit = Number(i.price ?? i.product.price);
    return {
      productId: i.productId,
      name: i.product.name,
      brand: i.product.category?.name ?? "",
      color: i.product.color?.name ?? "",
      image: i.product.images[0]?.url ?? "",
      size: i.sizeLabel,
      quantity: i.quantity,
      unitPrice: unit,
      lineTotal: unit * i.quantity,
    };
  });
  return {
    id: o.id,
    ref: orderRef(o.id),
    createdAt: o.createdAt.toISOString(),
    paidAt: o.paidAt?.toISOString() ?? null,
    payment: paymentState(o),
    amount: o.amount,
    mpesaReceipt: o.mpesaReceipt || (paymentState(o) === "paid" ? o.address : ""),
    items,
    subtotal: items.reduce((n, i) => n + i.lineTotal, 0),
    delivery: o.deliveryLabel
      ? { label: o.deliveryLabel, courier: o.courier, fee: o.deliveryFee, name: o.deliveryName, phone: o.deliveryPhone, address: o.deliveryAddress }
      : null,
    fulfillment: o.fulfillment,
    status: o.fulfillment ? FULFILLMENT_LABELS[o.fulfillment as Fulfillment] ?? "" : "",
    tracking: o.trackingCode || o.trackingUrl ? { code: o.trackingCode, url: o.trackingUrl } : null,
    steps: timeline(o),
  };
};

export type ShopperOrder = ReturnType<typeof toShopperOrder>;
