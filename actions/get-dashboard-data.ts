import prismadb from "@/lib/prismadb";
import {
  allocateOrderValue,
  isPaymentAttempt,
  isRevenueOrder,
  orderOutcome,
  orderValue,
  type MetricOrder,
  type OrderOutcome,
} from "@/lib/order-metrics";

export const RANGE_KEYS = ["7d", "30d", "90d", "12m"] as const;
export type RangeKey = (typeof RANGE_KEYS)[number];

export const RANGE_LABELS: Record<RangeKey, string> = {
  "7d": "Last 7 days",
  "30d": "Last 30 days",
  "90d": "Last 90 days",
  "12m": "Last 12 months",
};

export const parseRange = (value: string | string[] | undefined): RangeKey =>
  RANGE_KEYS.includes(value as RangeKey) ? (value as RangeKey) : "30d";

// Reports are bucketed in Nairobi time (UTC+3, no daylight saving).
const EAT_OFFSET_MS = 3 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

const startOfEatDay = (ms: number) =>
  Math.floor((ms + EAT_OFFSET_MS) / DAY_MS) * DAY_MS - EAT_OFFSET_MS;

/** Start of the EAT calendar month `monthsBack` months before the month containing `ms`. */
const startOfEatMonth = (ms: number, monthsBack = 0) => {
  const eat = new Date(ms + EAT_OFFSET_MS);
  return Date.UTC(eat.getUTCFullYear(), eat.getUTCMonth() - monthsBack, 1) - EAT_OFFSET_MS;
};

const eatDate = (ms: number) => new Date(ms + EAT_OFFSET_MS);

const shortDate = (ms: number) =>
  eatDate(ms).toLocaleDateString("en-KE", { day: "numeric", month: "short", timeZone: "UTC" });

const monthLabel = (ms: number) =>
  eatDate(ms).toLocaleDateString("en-KE", { month: "short", year: "2-digit", timeZone: "UTC" });

type Bucket = { start: number; end: number; label: string; tooltipLabel: string };

type Period = {
  start: number;
  end: number;
  previousStart: number;
  previousEnd: number;
  buckets: Bucket[];
};

const buildPeriod = (range: RangeKey, now: number): Period => {
  if (range === "12m") {
    const buckets: Bucket[] = [];
    for (let i = 11; i >= 0; i--) {
      const start = startOfEatMonth(now, i);
      const end = startOfEatMonth(now, i - 1);
      buckets.push({
        start,
        end,
        label: monthLabel(start),
        tooltipLabel: eatDate(start).toLocaleDateString("en-KE", {
          month: "long",
          year: "numeric",
          timeZone: "UTC",
        }),
      });
    }
    const start = buckets[0].start;
    return {
      start,
      end: now,
      previousStart: startOfEatMonth(now, 23),
      previousEnd: start,
      buckets,
    };
  }

  const days = range === "7d" ? 7 : range === "30d" ? 30 : 90;
  const bucketDays = range === "90d" ? 7 : 1;
  const todayStart = startOfEatDay(now);
  const start = todayStart - (days - 1) * DAY_MS;
  const buckets: Bucket[] = [];

  for (let b = start; b < todayStart + DAY_MS; b += bucketDays * DAY_MS) {
    const end = Math.min(b + bucketDays * DAY_MS, todayStart + DAY_MS);
    const lastDay = end - DAY_MS;
    buckets.push({
      start: b,
      end,
      label: shortDate(b),
      tooltipLabel:
        bucketDays === 1 ? shortDate(b) : `${shortDate(b)} to ${shortDate(lastDay)}`,
    });
  }

  return {
    start,
    end: now,
    previousStart: start - days * DAY_MS,
    previousEnd: start,
    buckets,
  };
};

type PeriodTotals = {
  revenue: number;
  paidOrders: number;
  attempts: number;
  paidAttempts: number;
};

const totalsFor = (orders: MetricOrder[]): PeriodTotals => {
  const paid = orders.filter(isRevenueOrder);
  const attempts = orders.filter(isPaymentAttempt);
  return {
    revenue: paid.reduce((sum, order) => sum + orderValue(order), 0),
    paidOrders: paid.length,
    attempts: attempts.length,
    paidAttempts: attempts.filter(isRevenueOrder).length,
  };
};

/**
 * Products shoppers have saved right now (wishlist), most saved first, with
 * the units in stock: demand the owner can restock or promote. Not tied to the
 * date range: saves are a standing list, not events.
 */
const mostSavedProducts = async (storeId: string) => {
  const groups = await prismadb.savedItem.groupBy({
    by: ["productId"],
    where: { storeId },
    _count: { productId: true },
    orderBy: { _count: { productId: "desc" } },
    take: 5,
  });
  if (groups.length === 0) return [];
  const products = await prismadb.product.findMany({
    where: { id: { in: groups.map((g) => g.productId) } },
    select: { id: true, name: true, variants: { select: { stock: true } } },
  });
  const byId = new Map(products.map((p) => [p.id, p]));
  return groups.flatMap((g) => {
    const p = byId.get(g.productId);
    return p ? [{ id: p.id, name: p.name, saves: g._count.productId, inStock: p.variants.reduce((n, v) => n + v.stock, 0) }] : [];
  });
};

export type DashboardData = Awaited<ReturnType<typeof getDashboardData>>;

export const getDashboardData = async (storeId: string, range: RangeKey) => {
  const now = Date.now();
  const period = buildPeriod(range, now);

  const [orders, recent] = await Promise.all([
    prismadb.order.findMany({
      where: { storeId, createdAt: { gte: new Date(period.previousStart) } },
      include: {
        orderItems: {
          include: {
            product: {
              select: { id: true, name: true, price: true, category: { select: { name: true } } },
            },
          },
        },
      },
    }),
    prismadb.order.findMany({
      where: { storeId },
      orderBy: { createdAt: "desc" },
      take: 6,
      include: {
        orderItems: {
          include: { product: { select: { id: true, name: true, price: true } } },
        },
      },
    }),
  ]);

  const inRange = (order: MetricOrder, start: number, end: number) => {
    const t = order.createdAt.getTime();
    return t >= start && t < end;
  };

  const current = orders.filter((o) => inRange(o, period.start, period.end + 1));
  const previous = orders.filter((o) => inRange(o, period.previousStart, period.previousEnd));

  const currentTotals = totalsFor(current);
  const previousTotals = totalsFor(previous);

  // Revenue over time
  const series = period.buckets.map((bucket) => {
    const paid = current.filter(
      (o) => isRevenueOrder(o) && inRange(o, bucket.start, bucket.end)
    );
    return {
      label: bucket.label,
      tooltipLabel: bucket.tooltipLabel,
      revenue: Math.round(paid.reduce((sum, o) => sum + orderValue(o), 0) * 100) / 100,
      orders: paid.length,
    };
  });

  // Revenue by category and product (order value split across its lines)
  const categories = new Map<string, { name: string; revenue: number; units: number }>();
  const products = new Map<string, { id: string; name: string; revenue: number; units: number }>();

  for (const order of current.filter(isRevenueOrder)) {
    for (const { item, revenue, units } of allocateOrderValue(order)) {
      const categoryName = item.product.category?.name ?? "Uncategorised";
      const c = categories.get(categoryName) ?? { name: categoryName, revenue: 0, units: 0 };
      c.revenue += revenue;
      c.units += units;
      categories.set(categoryName, c);

      const p = products.get(item.product.id) ?? {
        id: item.product.id,
        name: item.product.name,
        revenue: 0,
        units: 0,
      };
      p.revenue += revenue;
      p.units += units;
      products.set(item.product.id, p);
    }
  }

  const byCategory = Array.from(categories.values()).sort((a, b) => b.revenue - a.revenue);
  const topProducts = Array.from(products.values())
    .sort((a, b) => b.revenue - a.revenue || b.units - a.units)
    .slice(0, 5);

  // Payment outcomes for M-Pesa checkout attempts in range
  const attempts = current.filter(isPaymentAttempt);
  const outcomes: Record<OrderOutcome, number> = {
    paid: 0,
    failed: 0,
    awaiting: 0,
    not_completed: 0,
  };
  const reasons = new Map<string, number>();
  for (const order of attempts) {
    const outcome = orderOutcome(order, now);
    outcomes[outcome] += 1;
    if (outcome === "failed") {
      const reason = order.paymentMessage.trim() || "No reason given";
      reasons.set(reason, (reasons.get(reason) ?? 0) + 1);
    }
  }
  const failureReasons = Array.from(reasons.entries())
    .map(([reason, count]) => ({ reason, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 4);

  const recentOrders = recent.map((order) => ({
    id: order.id,
    createdAt: order.createdAt.toISOString(),
    items: order.orderItems.map((i) => ({ name: i.product.name, quantity: i.quantity || 1 })),
    value: orderValue(order),
    outcome: orderOutcome(order, now),
  }));

  const successRate = (t: PeriodTotals) => (t.attempts > 0 ? t.paidAttempts / t.attempts : null);

  return {
    range,
    rangeLabel: RANGE_LABELS[range],
    periodLabel: `${shortDate(period.start)} to ${shortDate(now)}`,
    kpis: {
      revenue: { current: currentTotals.revenue, previous: previousTotals.revenue },
      paidOrders: { current: currentTotals.paidOrders, previous: previousTotals.paidOrders },
      averageOrderValue: {
        current: currentTotals.paidOrders ? currentTotals.revenue / currentTotals.paidOrders : null,
        previous: previousTotals.paidOrders
          ? previousTotals.revenue / previousTotals.paidOrders
          : null,
      },
      successRate: {
        current: successRate(currentTotals),
        previous: successRate(previousTotals),
        attempts: currentTotals.attempts,
        paid: currentTotals.paidAttempts,
      },
    },
    series,
    byCategory,
    topProducts,
    mostSaved: await mostSavedProducts(storeId),
    outcomes,
    attemptCount: attempts.length,
    failureReasons,
    recentOrders,
  };
};
