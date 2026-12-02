import { formatKes, formatNumber } from "@/lib/utils";

type Row = { key: string; name: string; revenue: number; units: number };

/** Bar value: shillings (revenue) or a plain count (e.g. saves). */
const formatValue = (n: number, kind: "kes" | "count", countLabel: string) =>
  kind === "count" ? `${formatNumber(n)} ${countLabel}` : formatKes(Math.round(n));

/**
 * Ranked horizontal bars, one series (revenue, or a count) in the single series colour.
 * Value at the bar tip; units as secondary text. Bars are capped at 20px thick
 * with a 4px rounded data-end and a square baseline.
 */
export const RankedBars = ({
  rows,
  emptyText,
  unitLabel = "sold",
  valueKind = "kes",
  countLabel = "",
}: {
  rows: Row[];
  emptyText: string;
  unitLabel?: string;
  /** "count": the bar value is a number of things, shown with countLabel. */
  valueKind?: "kes" | "count";
  countLabel?: string;
}) => {
  if (rows.length === 0) {
    return <p className="py-6 text-sm text-muted-foreground">{emptyText}</p>;
  }

  const max = Math.max(...rows.map((r) => r.revenue), 1);

  return (
    <ol className="space-y-3">
      {rows.map((row) => {
        const pct = (row.revenue / max) * 100;
        return (
          <li key={row.key} className="grid grid-cols-[minmax(0,9rem)_1fr] items-center gap-3 sm:grid-cols-[minmax(0,11rem)_1fr]">
            <div className="min-w-0">
              <p className="truncate text-sm capitalize" title={row.name}>
                {row.name}
              </p>
              <p className="text-xs text-muted-foreground tabular">
                {formatNumber(row.units)} {unitLabel}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <div
                className="h-5 rounded-r-[4px]"
                style={{
                  width: `max(4px, ${pct * 0.7}%)`,
                  backgroundColor: "var(--chart-series)",
                }}
                title={`${row.name}: ${formatValue(row.revenue, valueKind, countLabel)}`}
                aria-hidden="true"
              />
              <span className="whitespace-nowrap text-sm font-medium tabular">
                {formatValue(row.revenue, valueKind, countLabel)}
              </span>
            </div>
          </li>
        );
      })}
    </ol>
  );
};
