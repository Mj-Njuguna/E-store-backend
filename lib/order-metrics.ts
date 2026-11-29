/**
 * Shared definitions for reporting. Every report (dashboard, orders page)
 * goes through these so the numbers always agree.
 */

type PriceLike = { toNumber(): number } | number | string;

export type MetricOrderItem = {
  quantity: number;
  /** Unit price charged at checkout (null on older orders: use the product price). */
  price?: PriceLike | null;
  product: {
    id: string;
    name: string;
    price: PriceLike;
    category?: { name: string } | null;
  };
};

export type MetricOrder = {
  id: string;
  isPaid: boolean;
  paymentStatus: string;
  paymentMessage: string;
  amount: number;
  checkoutRequestId: string;
  createdAt: Date;
  orderItems: MetricOrderItem[];
};

const toNumber = (value: PriceLike) =>
  typeof value === "object" ? value.toNumber() : Number(value);

/** Unit price of a line: what was charged, else the current product price. */
const unitPrice = (item: MetricOrderItem) => toNumber(item.price ?? item.product.price);

/** Sum of unit price x quantity for each line. */
export const itemsSubtotal = (order: Pick<MetricOrder, "orderItems">) =>
  order.orderItems.reduce((sum, item) => sum + unitPrice(item) * (item.quantity || 1), 0);

/**
 * What the order is worth in KES. M-Pesa orders record the amount actually
 * charged (Order.amount); older orders fall back to price x quantity.
 */
export const orderValue = (order: MetricOrder) =>
  order.amount > 0 ? order.amount : itemsSubtotal(order);

/** Money received: marked paid, or M-Pesa confirmed the payment. */
export const isRevenueOrder = (order: Pick<MetricOrder, "isPaid" | "paymentStatus">) =>
  order.isPaid || order.paymentStatus === "completed";

/**
 * An M-Pesa checkout attempt (created by the stkpush flow, which always sets
 * amount and, once Safaricom accepts, checkoutRequestId). Older checkouts
 * from before M-Pesa are not attempts.
 */
export const isPaymentAttempt = (order: Pick<MetricOrder, "amount" | "checkoutRequestId">) =>
  order.amount > 0 || order.checkoutRequestId !== "";

/** A payment prompt that has gone unanswered this long is treated as not completed. */
export const PENDING_TIMEOUT_MS = 15 * 60 * 1000;

export type OrderOutcome = "paid" | "failed" | "awaiting" | "not_completed";

export const OUTCOME_LABELS: Record<OrderOutcome, string> = {
  paid: "Paid",
  failed: "Failed",
  awaiting: "Awaiting payment",
  not_completed: "Not completed",
};

/**
 * Status shown to admins:
 * - paid: money received
 * - failed: M-Pesa reported a failure (reason in paymentMessage)
 * - awaiting: M-Pesa prompt sent less than 15 minutes ago, no answer yet
 * - not_completed: prompt never answered, or a pre-M-Pesa checkout left unpaid
 */
export const orderOutcome = (order: MetricOrder, now = Date.now()): OrderOutcome => {
  if (isRevenueOrder(order)) return "paid";
  if (order.paymentStatus === "failed") return "failed";
  if (isPaymentAttempt(order) && now - order.createdAt.getTime() < PENDING_TIMEOUT_MS) {
    return "awaiting";
  }
  return "not_completed";
};

/**
 * Split an order's value across its lines in proportion to each line's
 * subtotal, so per-product and per-category revenue add up to the order value.
 */
export const allocateOrderValue = (order: MetricOrder) => {
  const value = orderValue(order);
  const subtotal = itemsSubtotal(order);
  return order.orderItems.map((item) => {
    const line = unitPrice(item) * (item.quantity || 1);
    const share = subtotal > 0 ? line / subtotal : 1 / order.orderItems.length;
    return { item, revenue: value * share, units: item.quantity || 1 };
  });
};
