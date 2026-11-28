"use client";

import { useMemo, useState } from "react";

import { DataTable } from "@/components/ui/data-table";
import { Heading } from "@/components/ui/heading";
import { FilterBar } from "@/components/filters/filter-bar";
import type { ActiveChip } from "@/components/filters/active-filter-chips";
import { OUTCOME_LABELS, type OrderOutcome } from "@/lib/order-metrics";
import { cn, formatNumber } from "@/lib/utils";

import { columns, OrderColumn } from "./columns";

interface OrderClientProps {
  data: OrderColumn[];
}

const STATUSES: (OrderOutcome | "all")[] = ["all", "paid", "failed", "awaiting", "not_completed"];

type Range = "today" | "7d" | "30d" | "all";
const RANGES: { value: Range; label: string }[] = [
  { value: "today", label: "Today" },
  { value: "7d", label: "7 days" },
  { value: "30d", label: "30 days" },
  { value: "all", label: "All time" },
];

type Sort = "newest" | "amount-desc" | "amount-asc";
const SORTS: { value: Sort; label: string }[] = [
  { value: "newest", label: "Newest first" },
  { value: "amount-desc", label: "Amount, high to low" },
  { value: "amount-asc", label: "Amount, low to high" },
];

/** Start of the range in ms, in the browser's local time. */
const rangeStart = (range: Range) => {
  if (range === "all") return -Infinity;
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  if (range === "7d") start.setDate(start.getDate() - 6);
  if (range === "30d") start.setDate(start.getDate() - 29);
  return start.getTime();
};

const segment = (active: boolean) =>
  cn(
    "flex items-center gap-2 border-r border-border px-3 py-2 text-sm transition-colors last:border-r-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
    active ? "bg-primary font-medium text-primary-foreground" : "text-muted-foreground hover:bg-accent hover:text-foreground"
  );

export const OrderClient: React.FC<OrderClientProps> = ({
  data
}) => {
  const [status, setStatus] = useState<OrderOutcome | "all">("all");
  const [search, setSearch] = useState("");
  const [range, setRange] = useState<Range>("all");
  const [sort, setSort] = useState<Sort>("newest");

  const matchesSearchAndRange = useMemo(() => {
    const q = search.trim().toLowerCase();
    const from = rangeStart(range);
    return (order: OrderColumn) =>
      new Date(order.createdAt).getTime() >= from &&
      (!q || `${order.products} ${order.phone} ${order.receipt}`.toLowerCase().includes(q));
  }, [search, range]);

  // Status counts respect search and date, but not the status itself.
  const counts = useMemo(() => {
    const c: Record<string, number> = { all: 0 };
    for (const order of data) {
      if (!matchesSearchAndRange(order)) continue;
      c.all += 1;
      c[order.outcome] = (c[order.outcome] ?? 0) + 1;
    }
    return c;
  }, [data, matchesSearchAndRange]);

  const visible = useMemo(() => {
    const list = data.filter(
      (order) => matchesSearchAndRange(order) && (status === "all" || order.outcome === status)
    );
    if (sort === "amount-desc") return [...list].sort((a, b) => b.amount - a.amount);
    if (sort === "amount-asc") return [...list].sort((a, b) => a.amount - b.amount);
    return list; // already newest first from the server
  }, [data, matchesSearchAndRange, status, sort]);

  const chips: ActiveChip[] = [
    ...(status !== "all" ? [{ key: "status", label: OUTCOME_LABELS[status], onRemove: () => setStatus("all") }] : []),
    ...(range !== "all"
      ? [{ key: "range", label: RANGES.find((r) => r.value === range)!.label, onRemove: () => setRange("all") }]
      : []),
    ...(search.trim() ? [{ key: "q", label: `“${search.trim()}”`, onRemove: () => setSearch("") }] : []),
  ];

  const clearAll = () => {
    setStatus("all");
    setRange("all");
    setSearch("");
  };

  return (
    <>
      <Heading
        title="Orders"
        description="Every checkout, newest first. Paid orders show their M-Pesa receipt."
      />

      <div role="group" aria-label="Filter by payment status" className="flex flex-wrap border border-border bg-card">
        {STATUSES.map((key) => (
          <button key={key} type="button" onClick={() => setStatus(key)} aria-pressed={key === status} className={segment(key === status)}>
            {key === "all" ? "All" : OUTCOME_LABELS[key]}
            <span className="tabular text-xs opacity-80">{formatNumber(counts[key] ?? 0)}</span>
          </button>
        ))}
      </div>

      <FilterBar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search items, phone or receipt"
        chips={chips}
        onClearAll={clearAll}
        shown={visible.length}
        total={data.length}
        noun={["order", "orders"]}
        trailing={
          <label className="flex items-center gap-2 text-sm">
            <span className="text-muted-foreground">Sort</span>
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as Sort)}
              className="h-9 border border-input bg-background px-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {SORTS.map((s) => (
                <option key={s.value} value={s.value}>{s.label}</option>
              ))}
            </select>
          </label>
        }
      >
        <div role="group" aria-label="Date range" className="flex border border-border">
          {RANGES.map((r) => (
            <button key={r.value} type="button" onClick={() => setRange(r.value)} aria-pressed={r.value === range} className={cn(segment(r.value === range), "py-1.5")}>
              {r.label}
            </button>
          ))}
        </div>
      </FilterBar>

      <DataTable
        columns={columns}
        data={visible}
        emptyText={
          data.length === 0
            ? "No orders yet. They appear here as soon as a customer checks out."
            : "No orders match these filters. Remove a filter or clear them all."
        }
      />
    </>
  );
};
