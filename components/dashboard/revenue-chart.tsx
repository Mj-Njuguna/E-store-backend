"use client";

import { useState, type KeyboardEvent } from "react";
import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";

import type { BucketUnit } from "@/actions/get-dashboard-data";
import { cn, formatKes, formatNumber } from "@/lib/utils";

export type RevenuePoint = {
  label: string;
  tooltipLabel: string;
  revenue: number;
  orders: number;
  previousLabel: string;
  previousRevenue: number;
  previousOrders: number;
  missedRevenue: number;
  missedCount: number;
  partial: boolean;
};

type Metric = "revenue" | "orders";
type View = "each" | "running";

const UNIT_WORDS: Record<BucketUnit, { one: string; many: string; current: string }> = {
  day: { one: "day", many: "Days", current: "Today" },
  week: { one: "week", many: "Weeks", current: "This week" },
  month: { one: "month", many: "Months", current: "This month" },
};

const compact = new Intl.NumberFormat("en-KE", { notation: "compact", maximumFractionDigits: 1 });

const cumulative = (values: number[]) => {
  let total = 0;
  return values.map((v) => (total += v));
};

/** Axis top and step: four even steps of 1, 2, 2.5, 3, 4, 5, 6 or 8 × a power of ten. */
const niceScale = (max: number) => {
  const rough = Math.max(max, 1) / 4;
  const power = Math.pow(10, Math.floor(Math.log10(rough)));
  const step = Math.max(1, ([1, 2, 2.5, 3, 4, 5, 6, 8, 10].find((k) => k * power >= rough) ?? 10) * power);
  return { step, top: step * 4 };
};

const plural = (n: number, word: string) => `${formatNumber(n)} ${word}${n === 1 ? "" : "s"}`;

/** "+12% vs previous period", or a plain note when there is nothing to compare. */
const change = (current: number, previous: number) => {
  if (previous === 0) {
    return current === 0
      ? { text: "Same as before", direction: "flat" as const }
      : { text: "None in previous period", direction: "none" as const };
  }
  const pct = Math.round(((current - previous) / previous) * 100);
  if (pct === 0) return { text: "Same as before", direction: "flat" as const };
  return { text: `${pct > 0 ? "+" : ""}${pct}% vs previous period`, direction: pct > 0 ? ("up" as const) : ("down" as const) };
};

const Segmented = <T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
}) => (
  <div role="group" aria-label={label} className="flex border border-border bg-card">
    {options.map((o) => (
      <button
        key={o.value}
        type="button"
        aria-pressed={o.value === value}
        onClick={() => onChange(o.value)}
        className={cn(
          "border-r border-border px-3 py-1.5 text-sm transition-colors last:border-r-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
          o.value === value ? "bg-primary font-medium text-primary-foreground" : "text-muted-foreground hover:bg-accent hover:text-foreground"
        )}
      >
        {o.label}
      </button>
    ))}
  </div>
);

/** One field of the summary row: two columns on phones, four from sm up. */
const Field = ({
  label,
  value,
  note,
  muted,
  children,
}: {
  label: string;
  value: string;
  note?: string;
  muted?: boolean;
  children?: React.ReactNode;
}) => (
  <div className="border-border py-3 pr-3 [&:nth-child(-n+2)]:border-b sm:[&:nth-child(-n+2)]:border-b-0 [&:nth-child(even)]:border-l [&:nth-child(even)]:pl-3 sm:pl-4 sm:[&:nth-child(even)]:pl-4 sm:[&:not(:first-child)]:border-l sm:first:pl-0">
    <p className="text-xs text-muted-foreground">{label}</p>
    <p className={cn("mt-1 text-xl font-bold sm:text-2xl", muted && "text-muted-foreground")}>{value}</p>
    {children ?? (note && <p className="mt-0.5 text-xs text-muted-foreground">{note}</p>)}
  </div>
);

/**
 * Revenue (or paid orders) per day, week or month, against the same stretch of
 * the previous period: bars for this period, a grey mark for the previous one.
 * "Running total" shows both as lines, to read whether the shop is ahead.
 * The bar still in progress (today) is lighter and reads "so far".
 * Hover, tap, or focus the plot and use the arrow keys for one bar's figures;
 * every figure is also in the table.
 */
export const RevenueChart = ({
  data,
  unit,
  previousPeriodLabel,
}: {
  data: RevenuePoint[];
  unit: BucketUnit;
  previousPeriodLabel: string;
}) => {
  const [metric, setMetric] = useState<Metric>("revenue");
  const [view, setView] = useState<View>("each");
  const [active, setActive] = useState<number | null>(null);

  const hasData = data.some((d) => d.revenue > 0 || d.previousRevenue > 0);
  if (!hasData) {
    return (
      <div className="flex h-[200px] flex-col items-center justify-center border border-dashed border-border text-center">
        <p className="font-medium">No paid orders in this period</p>
        <p className="mt-1 max-w-xs text-sm text-muted-foreground">
          Revenue appears here once customers complete M-Pesa checkout. Try a longer period.
        </p>
      </div>
    );
  }

  const words = UNIT_WORDS[unit];
  const n = data.length;
  const last = n - 1;
  const running = view === "running";
  const isRevenue = metric === "revenue";
  const fmt = (v: number) => (isRevenue ? formatKes(v) : plural(v, "order"));

  const baseCurrent = data.map((d) => (isRevenue ? d.revenue : d.orders));
  const basePrevious = data.map((d) => (isRevenue ? d.previousRevenue : d.previousOrders));
  const current = running ? cumulative(baseCurrent) : baseCurrent;
  const previous = running ? cumulative(basePrevious) : basePrevious;

  const { step, top } = niceScale(Math.max(...current, ...previous));
  const pct = (v: number) => (v / top) * 100;

  const total = baseCurrent.reduce((a, b) => a + b, 0);
  const previousTotal = basePrevious.reduce((a, b) => a + b, 0);
  const delta = change(total, previousTotal);
  const DeltaIcon = delta.direction === "up" ? ArrowUpRight : delta.direction === "down" ? ArrowDownRight : Minus;
  const best = baseCurrent.reduce((b, v, i) => (v > baseCurrent[b] ? i : b), 0);
  const withSale = data.filter((d) => d.orders > 0).length;
  const previousWithSale = data.filter((d) => d.previousOrders > 0).length;
  const lastPartial = data[last].partial;
  const gap = current[last] - previous[last];

  // x labels: all when few bars, else every 2nd or 7th, plus the bar in progress.
  const stride = n <= 8 ? 1 : n <= 14 ? 2 : 7;
  const tick = (i: number) => {
    if (i === last && lastPartial) return words.current;
    if (i % stride !== 0) return "";
    if (lastPartial && i !== last && last - i < Math.min(3, stride + 1)) return "";
    return data[i].label;
  };

  const point = active === null ? null : data[active];
  const tip =
    point && active !== null
      ? {
          title: running ? `By ${point.tooltipLabel}` : `${point.tooltipLabel}${point.partial ? ", so far" : ""}`,
          value: fmt(current[active]),
          sub: running ? `since ${data[0].tooltipLabel}` : isRevenue ? plural(point.orders, "paid order") : formatKes(point.revenue),
          previous: running
            ? `Last period by then: ${fmt(previous[active])}`
            : `Same ${words.one} last period (${point.previousLabel}): ${fmt(basePrevious[active])}`,
          missed:
            !running && point.missedCount > 0
              ? `${formatKes(point.missedRevenue)} not collected: ${plural(point.missedCount, "checkout")} unpaid`
              : "",
        }
      : null;
  const tipAlign =
    active === null ? "" : active < n * 0.2 ? "-translate-x-[12%]" : active > n * 0.8 ? "-translate-x-[88%]" : "-translate-x-1/2";

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault();
      const move = e.key === "ArrowLeft" ? -1 : 1;
      setActive((a) => Math.min(last, Math.max(0, (a ?? last + (move > 0 ? -1 : 1)) + move)));
    } else if (e.key === "Home" || e.key === "End") {
      e.preventDefault();
      setActive(e.key === "Home" ? 0 : last);
    } else if (e.key === "Escape") {
      setActive(null);
    }
  };

  const x = (i: number) => ((i + 0.5) / n) * 1000;
  const y = (v: number) => 1000 - (v / top) * 1000;
  const line = (values: number[]) => values.map((v, i) => `${x(i)},${y(v)}`).join(" ");
  const partialFill =
    "bg-[color-mix(in_srgb,var(--chart-series)_35%,transparent)] shadow-[inset_0_2px_0_var(--chart-series)]";

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <Segmented<Metric>
          label="Measure"
          value={metric}
          onChange={setMetric}
          options={[
            { value: "revenue", label: "Revenue" },
            { value: "orders", label: "Orders" },
          ]}
        />
        <Segmented<View>
          label="View"
          value={view}
          onChange={(v) => {
            setView(v);
            setActive(null);
          }}
          options={[
            { value: "each", label: `Each ${words.one}` },
            { value: "running", label: "Running total" },
          ]}
        />
      </div>

      <div className="grid grid-cols-2 border-y border-border sm:grid-cols-4">
        <Field label="This period" value={fmt(total)}>
          <p
            className={cn(
              "mt-0.5 flex items-center gap-1 text-xs",
              delta.direction === "up" && "text-status-good-text",
              delta.direction === "down" && "text-destructive",
              (delta.direction === "flat" || delta.direction === "none") && "text-muted-foreground"
            )}
          >
            {delta.direction !== "none" && <DeltaIcon className="h-3.5 w-3.5" aria-hidden="true" />}
            {delta.text}
          </p>
        </Field>
        <Field label="Previous period" value={fmt(previousTotal)} note={previousPeriodLabel} muted />
        <Field
          label={`Best ${words.one}`}
          value={total > 0 ? fmt(baseCurrent[best]) : "None yet"}
          note={total > 0 ? data[best].tooltipLabel : undefined}
        />
        <Field label={`${words.many} with a sale`} value={`${withSale} of ${n}`} note={`${previousWithSale} of ${n} last period`} />
      </div>

      <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 bg-[var(--chart-series)]" aria-hidden="true" />
          This period
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-0.5 w-4 bg-[var(--chart-previous)]" aria-hidden="true" />
          Previous period, same {words.one}
        </span>
        {!running && lastPartial && (
          <span className="flex items-center gap-1.5">
            <span className={cn("h-2.5 w-2.5", partialFill)} aria-hidden="true" />
            {words.current} so far
          </span>
        )}
        {running && (
          <span className="font-semibold text-foreground">
            {gap === 0
              ? "Level with last period at this point"
              : `${fmt(Math.abs(gap))} ${gap > 0 ? "ahead of" : "behind"} last period at this point`}
          </span>
        )}
      </div>

      <div className="flex gap-2">
        <div className="relative h-60 w-10 shrink-0 text-xs text-muted-foreground" aria-hidden="true">
          {[0, 1, 2, 3, 4].map((k) => (
            <span key={k} className="tabular absolute right-0 translate-y-1/2" style={{ bottom: `${k * 25}%` }}>
              {compact.format(k * step)}
            </span>
          ))}
        </div>
        <div className="min-w-0 flex-1">
          <div
            role="group"
            tabIndex={0}
            aria-label={`${isRevenue ? "Revenue" : "Paid orders"} each ${words.one}, ${
              running ? "running total" : "against the previous period"
            }. Use the arrow keys to read each ${words.one}; a table follows.`}
            onKeyDown={onKeyDown}
            onBlur={() => setActive(null)}
            onMouseLeave={() => setActive(null)}
            className="relative h-60 border-b border-[var(--chart-axis)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {[1, 2, 3, 4].map((k) => (
              <div
                key={k}
                className="absolute inset-x-0 h-px bg-[var(--chart-grid)]"
                style={{ bottom: `${k * 25}%` }}
                aria-hidden="true"
              />
            ))}

            <div className="absolute inset-0 flex gap-0.5" aria-hidden="true">
              {data.map((d, i) => (
                <div
                  key={d.tooltipLabel}
                  onMouseEnter={() => setActive(i)}
                  onPointerDown={() => setActive(i)}
                  className={cn("relative flex h-full min-w-0 flex-1 items-end justify-center", active === i && "bg-muted")}
                >
                  {!running && (
                    <>
                      {i === best && total > 0 && (
                        <span
                          className="absolute left-1/2 -translate-x-1/2 whitespace-nowrap text-xs font-semibold"
                          style={{ bottom: `calc(${pct(current[i])}% + 4px)` }}
                        >
                          {isRevenue ? compact.format(current[i]) : current[i]}
                        </span>
                      )}
                      {current[i] > 0 && (
                        <span
                          className={cn("block w-2/3", d.partial ? partialFill : "bg-[var(--chart-series)]")}
                          style={{ height: `${pct(current[i])}%` }}
                        />
                      )}
                      {previous[i] > 0 && (
                        <span
                          className="absolute inset-x-[10%] h-0.5 bg-[var(--chart-previous)]"
                          style={{ bottom: `calc(${pct(previous[i])}% - 1px)` }}
                        />
                      )}
                    </>
                  )}
                </div>
              ))}
            </div>

            {running && (
              <svg
                viewBox="0 0 1000 1000"
                preserveAspectRatio="none"
                className="pointer-events-none absolute inset-0 h-full w-full overflow-visible"
                aria-hidden="true"
              >
                <polyline points={line(previous)} fill="none" stroke="var(--chart-previous)" strokeWidth={2} vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
                <polyline points={line(current)} fill="none" stroke="var(--chart-series)" strokeWidth={2} vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
              </svg>
            )}
            {running && active !== null && (
              <>
                <span
                  className="pointer-events-none absolute h-2.5 w-2.5 -translate-x-1/2 translate-y-1/2 rounded-full border-2 border-card bg-[var(--chart-previous)]"
                  style={{ left: `${x(active) / 10}%`, bottom: `${pct(previous[active])}%` }}
                  aria-hidden="true"
                />
                <span
                  className="pointer-events-none absolute h-2.5 w-2.5 -translate-x-1/2 translate-y-1/2 rounded-full border-2 border-card bg-[var(--chart-series)]"
                  style={{ left: `${x(active) / 10}%`, bottom: `${pct(current[active])}%` }}
                  aria-hidden="true"
                />
              </>
            )}

            {tip && active !== null && (
              <div
                className={cn(
                  "pointer-events-none absolute top-2 z-10 min-w-[13rem] border border-border bg-popover px-3 py-2 text-sm text-popover-foreground shadow-sm",
                  tipAlign
                )}
                style={{ left: `${((active + 0.5) / n) * 100}%` }}
                aria-hidden="true"
              >
                <p className="text-muted-foreground">{tip.title}</p>
                <p className="mt-0.5 font-semibold">{tip.value}</p>
                <p className="text-xs text-muted-foreground">{tip.sub}</p>
                <p className="mt-1.5 border-t border-border pt-1.5 text-xs text-muted-foreground">{tip.previous}</p>
                {tip.missed && <p className="mt-0.5 text-xs text-muted-foreground">{tip.missed}</p>}
              </div>
            )}
          </div>
          <div className="flex gap-0.5 pt-1.5 text-xs text-muted-foreground" aria-hidden="true">
            {data.map((d, i) => (
              <span key={d.tooltipLabel} className="flex min-w-0 flex-1 justify-center whitespace-nowrap">
                {tick(i)}
              </span>
            ))}
          </div>
          <p className="sr-only" aria-live="polite">
            {tip ? [tip.title, tip.value, tip.sub, tip.previous, tip.missed].filter(Boolean).join(". ") : ""}
          </p>
        </div>
      </div>

      <details className="text-sm">
        <summary className="cursor-pointer text-muted-foreground hover:text-foreground">Show as table</summary>
        <div className="mt-2 max-h-64 overflow-auto border border-border">
          <table className="w-full text-sm tabular">
            <thead className="sticky top-0 bg-card">
              <tr className="border-b border-border text-left text-muted-foreground">
                <th className="px-3 py-2 font-medium">Period</th>
                <th className="px-3 py-2 text-right font-medium">Paid orders</th>
                <th className="px-3 py-2 text-right font-medium">Revenue</th>
                <th className="px-3 py-2 text-right font-medium">Previous period</th>
                <th className="px-3 py-2 text-right font-medium">Not collected</th>
              </tr>
            </thead>
            <tbody>
              {data.map((d) => (
                <tr key={d.tooltipLabel} className="border-b border-border last:border-0">
                  <td className="px-3 py-1.5">
                    {d.tooltipLabel}
                    {d.partial ? " (so far)" : ""}
                  </td>
                  <td className="px-3 py-1.5 text-right">{formatNumber(d.orders)}</td>
                  <td className="px-3 py-1.5 text-right">{formatKes(d.revenue)}</td>
                  <td className="px-3 py-1.5 text-right text-muted-foreground">{formatKes(d.previousRevenue)}</td>
                  <td className="px-3 py-1.5 text-right text-muted-foreground">
                    {d.missedCount ? formatKes(d.missedRevenue) : "None"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
};
