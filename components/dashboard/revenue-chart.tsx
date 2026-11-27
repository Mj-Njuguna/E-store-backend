"use client";

import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type TooltipProps,
} from "recharts";

import { formatKes, formatNumber, kesAxisFormatter } from "@/lib/utils";

type Point = { label: string; tooltipLabel: string; revenue: number; orders: number };

const ChartTooltip = ({ active, payload }: TooltipProps<number, string>) => {
  if (!active || !payload?.length) return null;
  const point = payload[0].payload as Point;
  return (
    <div className="border border-border bg-popover px-3 py-2 text-sm text-popover-foreground">
      <p className="text-muted-foreground">{point.tooltipLabel}</p>
      <p className="mt-0.5 font-semibold tabular">{formatKes(point.revenue)}</p>
      <p className="text-xs text-muted-foreground tabular">
        {formatNumber(point.orders)} paid {point.orders === 1 ? "order" : "orders"}
      </p>
    </div>
  );
};

/**
 * Single series (revenue), so no legend: the card title names it.
 * 2px line, 10% wash, hairline solid gridlines, crosshair tooltip.
 */
export const RevenueChart = ({ data }: { data: Point[] }) => {
  const hasRevenue = data.some((d) => d.revenue > 0);
  const formatTick = kesAxisFormatter(Math.max(...data.map((d) => d.revenue), 0));

  return (
    <div>
      {hasRevenue ? (
        <div className="h-[280px] w-full" role="img" aria-label="Revenue over time. A table view follows.">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
              <CartesianGrid vertical={false} stroke="var(--chart-grid)" strokeWidth={1} />
              <XAxis
                dataKey="label"
                tickLine={false}
                axisLine={{ stroke: "var(--chart-axis)" }}
                tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 12 }}
                minTickGap={24}
                interval="preserveStartEnd"
              />
              <YAxis
                tickLine={false}
                axisLine={false}
                tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 12 }}
                tickFormatter={formatTick}
                width={84}
                allowDecimals={false}
              />
              <Tooltip
                content={<ChartTooltip />}
                cursor={{ stroke: "var(--chart-axis)", strokeWidth: 1 }}
                isAnimationActive={false}
              />
              <Area
                type="monotone"
                dataKey="revenue"
                stroke="var(--chart-series)"
                strokeWidth={2}
                strokeLinejoin="round"
                strokeLinecap="round"
                fill="var(--chart-series)"
                fillOpacity={0.1}
                dot={false}
                activeDot={{ r: 5, fill: "var(--chart-series)", stroke: "hsl(var(--card))", strokeWidth: 2 }}
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <div className="flex h-[200px] flex-col items-center justify-center border border-dashed border-border text-center">
          <p className="font-medium">No paid orders in this period</p>
          <p className="mt-1 max-w-xs text-sm text-muted-foreground">
            Revenue appears here once customers complete M-Pesa checkout. Try a longer period.
          </p>
        </div>
      )}

      {hasRevenue && (
        <details className="mt-3 text-sm">
          <summary className="cursor-pointer text-muted-foreground hover:text-foreground">
            Show as table
          </summary>
          <div className="mt-2 max-h-64 overflow-auto border border-border">
            <table className="w-full text-sm tabular">
              <thead className="sticky top-0 bg-card">
                <tr className="border-b border-border text-left text-muted-foreground">
                  <th className="px-3 py-2 font-medium">Period</th>
                  <th className="px-3 py-2 text-right font-medium">Paid orders</th>
                  <th className="px-3 py-2 text-right font-medium">Revenue</th>
                </tr>
              </thead>
              <tbody>
                {data.map((d) => (
                  <tr key={d.tooltipLabel} className="border-b border-border last:border-0">
                    <td className="px-3 py-1.5">{d.tooltipLabel}</td>
                    <td className="px-3 py-1.5 text-right">{formatNumber(d.orders)}</td>
                    <td className="px-3 py-1.5 text-right">{formatKes(d.revenue)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      )}
    </div>
  );
};
