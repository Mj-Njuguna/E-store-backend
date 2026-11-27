import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";

import { cn, formatKes, formatNumber } from "@/lib/utils";
import type { DashboardData } from "@/actions/get-dashboard-data";

type Delta = { text: string; direction: "up" | "down" | "flat" | "none" };

const pctDelta = (current: number | null, previous: number | null): Delta => {
  if (current === null || previous === null) return { text: "No earlier data", direction: "none" };
  if (previous === 0) {
    return current === 0
      ? { text: "Same as before", direction: "flat" }
      : { text: "None in previous period", direction: "none" };
  }
  const change = (current - previous) / previous;
  if (Math.abs(change) < 0.005) return { text: "Same as before", direction: "flat" };
  return {
    text: `${change > 0 ? "+" : ""}${Math.round(change * 100)}% vs previous period`,
    direction: change > 0 ? "up" : "down",
  };
};

const pointsDelta = (current: number | null, previous: number | null): Delta => {
  if (current === null || previous === null) return { text: "No earlier data", direction: "none" };
  const points = Math.round((current - previous) * 100);
  if (points === 0) return { text: "Same as before", direction: "flat" };
  return {
    text: `${points > 0 ? "+" : ""}${points} pts vs previous period`,
    direction: points > 0 ? "up" : "down",
  };
};

const DeltaLine = ({ delta }: { delta: Delta }) => {
  const Icon =
    delta.direction === "up" ? ArrowUpRight : delta.direction === "down" ? ArrowDownRight : Minus;
  return (
    <p
      className={cn(
        "mt-1 flex items-center gap-1 text-xs",
        delta.direction === "up" && "text-status-good-text",
        delta.direction === "down" && "text-destructive",
        (delta.direction === "flat" || delta.direction === "none") && "text-muted-foreground"
      )}
    >
      {delta.direction !== "none" && <Icon className="h-3.5 w-3.5" aria-hidden="true" />}
      {delta.text}
    </p>
  );
};

/**
 * One label strip divided into fields (metric, value, change), rather than
 * four floating cards: the four numbers are read together.
 */
export const KpiStrip = ({ kpis }: { kpis: DashboardData["kpis"] }) => {
  const rate = kpis.successRate;
  const fields = [
    {
      label: "Revenue",
      value: formatKes(kpis.revenue.current),
      delta: pctDelta(kpis.revenue.current, kpis.revenue.previous),
    },
    {
      label: "Paid orders",
      value: formatNumber(kpis.paidOrders.current),
      delta: pctDelta(kpis.paidOrders.current, kpis.paidOrders.previous),
    },
    {
      label: "Average order",
      value:
        kpis.averageOrderValue.current === null ? "None yet" : formatKes(kpis.averageOrderValue.current),
      delta: pctDelta(kpis.averageOrderValue.current, kpis.averageOrderValue.previous),
    },
    {
      label: "Checkout success",
      value: rate.current === null ? "No attempts" : `${Math.round(rate.current * 100)}%`,
      detail:
        rate.attempts > 0
          ? `${formatNumber(rate.paid)} of ${formatNumber(rate.attempts)} M-Pesa checkouts paid`
          : "No M-Pesa checkouts in this period",
      delta: pointsDelta(rate.current, rate.previous),
    },
  ];

  return (
    <dl className="grid grid-cols-2 border border-border bg-card lg:grid-cols-4">
      {fields.map((field, i) => (
        <div
          key={field.label}
          className={cn(
            "border-border p-4 sm:p-5",
            i % 2 === 1 && "border-l",
            i >= 2 && "border-t lg:border-t-0",
            i === 2 && "lg:border-l"
          )}
        >
          <dt className="text-sm text-muted-foreground">{field.label}</dt>
          <dd className="mt-2 text-2xl font-semibold tabular wide sm:text-3xl">{field.value}</dd>
          {"detail" in field && field.detail && (
            <dd className="mt-1 text-xs text-muted-foreground">{field.detail}</dd>
          )}
          <dd>
            <DeltaLine delta={field.delta} />
          </dd>
        </div>
      ))}
    </dl>
  );
};
