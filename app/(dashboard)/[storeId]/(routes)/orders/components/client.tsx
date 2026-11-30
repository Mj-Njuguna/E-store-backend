"use client";

import { useAdminTemplate } from "@/components/admin-template";

import { useMemo, useState } from "react";
import axios from "axios";
import { toast } from "react-hot-toast";
import { useParams, useRouter } from "next/navigation";
import type { ColumnDef } from "@tanstack/react-table";
import { Download, Trash } from "lucide-react";

import { Button } from "@/components/ui/button";
import { AlertModal } from "@/components/modals/alert-modal";
import { downloadCsv, toCsv } from "@/lib/csv";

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

const stamp = (iso: string) => {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

export const OrderClient: React.FC<OrderClientProps> = ({
  data
}) => {
  const params = useParams();
  const router = useRouter();
  const { w } = useAdminTemplate();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [confirm, setConfirm] = useState<string[] | null>(null);
  const [deleting, setDeleting] = useState(false);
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

  // Only orders that never got paid (and are past the payment timeout) can be deleted.
  const deletableVisible = visible.filter((o) => o.deletable);
  const selectedVisible = deletableVisible.filter((o) => selected.has(o.id));
  const toggle = (id: string) =>
    setSelected((cur) => {
      const next = new Set(cur);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const allChecked = deletableVisible.length > 0 && selectedVisible.length === deletableVisible.length;

  const tableColumns = useMemo<ColumnDef<OrderColumn>[]>(
    () => [
      {
        id: "select",
        header: () =>
          deletableVisible.length > 0 ? (
            <input
              type="checkbox"
              aria-label="Select every order that can be deleted"
              checked={allChecked}
              onChange={() => setSelected(allChecked ? new Set() : new Set(deletableVisible.map((o) => o.id)))}
              className="h-4 w-4"
            />
          ) : null,
        cell: ({ row }) =>
          row.original.deletable ? (
            <input
              type="checkbox"
              aria-label={`Select order ${row.original.ref}`}
              checked={selected.has(row.original.id)}
              onChange={() => toggle(row.original.id)}
              className="h-4 w-4"
            />
          ) : null,
      },
      ...columns,
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [selected, allChecked, deletableVisible.length]
  );

  const remove = async () => {
    if (!confirm) return;
    try {
      setDeleting(true);
      const { data: result } = await axios.delete(`/api/${params.storeId}/orders`, { data: { ids: confirm } });
      toast.success(
        result.kept
          ? `Deleted ${result.deleted}. Kept ${result.kept} that were paid or still in progress.`
          : `Deleted ${result.deleted} ${result.deleted === 1 ? "order" : "orders"}.`
      );
      setSelected(new Set());
      setConfirm(null);
      router.refresh();
    } catch (error: any) {
      toast.error(error?.response?.data?.message ?? "Couldn't delete. Try again.");
    } finally {
      setDeleting(false);
    }
  };

  const rangeLabel = range === "all" ? "all-time" : range;
  const today = stamp(new Date().toISOString()).slice(0, 10);

  /** One row per order, exactly as filtered on screen. */
  const downloadOrders = () => {
    const rows = visible.map((o) => [
      stamp(o.createdAt),
      o.ref,
      OUTCOME_LABELS[o.outcome],
      o.fulfillment,
      o.lines.map((l) => `${l.brand ? `${l.brand} ` : ""}${l.name}${l.size ? ` ${l.size}` : ""} x${l.quantity}`).join("; "),
      o.units,
      o.amount,
      o.delivery,
      o.deliveryFee || "",
      o.receipt,
      o.phone,
      o.failureReason,
    ]);
    downloadCsv(
      `orders-${rangeLabel}-${today}.csv`,
      toCsv(["Date", "Order", "Payment", "Fulfilment", "Items", w.Items, "Amount (KSh)", "Delivery", "Delivery fee (KSh)", "M-Pesa receipt", "Phone", "Failure reason"], rows)
    );
  };

  /** Pairs sold and revenue per product and size, from the paid orders on screen. */
  const downloadSales = () => {
    const sales = new Map<string, { brand: string; name: string; size: string; pairs: number; revenue: number }>();
    for (const o of visible) {
      if (o.outcome !== "paid") continue;
      for (const l of o.lines) {
        const key = `${l.brand}|${l.name}|${l.size}`;
        const row = sales.get(key) ?? { brand: l.brand, name: l.name, size: l.size, pairs: 0, revenue: 0 };
        row.pairs += l.quantity;
        row.revenue += l.unitPrice * l.quantity;
        sales.set(key, row);
      }
    }
    const list = Array.from(sales.values()).sort((a, b) => b.revenue - a.revenue);
    const total = list.reduce((t, r) => ({ pairs: t.pairs + r.pairs, revenue: t.revenue + r.revenue }), { pairs: 0, revenue: 0 });
    downloadCsv(
      `sales-by-product-${rangeLabel}-${today}.csv`,
      toCsv(
        [w.Group, "Product", "Size", `${w.Items} sold`, "Revenue (KSh)"],
        [...list.map((r) => [r.brand, r.name, r.size, r.pairs, Math.round(r.revenue)]), ["Total", "", "", total.pairs, Math.round(total.revenue)]]
      )
    );
  };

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

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {selectedVisible.length > 0 ? (
            <Button variant="destructive" size="sm" onClick={() => setConfirm(selectedVisible.map((o) => o.id))}>
              <Trash className="mr-2 h-4 w-4" /> Delete {selectedVisible.length} selected
            </Button>
          ) : (
            deletableVisible.length > 0 && (
              <Button variant="outline" size="sm" onClick={() => setConfirm(deletableVisible.map((o) => o.id))}>
                <Trash className="mr-2 h-4 w-4" /> Delete {deletableVisible.length} failed or not completed
              </Button>
            )
          )}
          <span className="text-xs text-muted-foreground">Paid orders are kept as records and can&apos;t be deleted.</span>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={downloadOrders} disabled={visible.length === 0}>
            <Download className="mr-2 h-4 w-4" /> Orders (CSV)
          </Button>
          <Button variant="outline" size="sm" onClick={downloadSales} disabled={!visible.some((o) => o.outcome === "paid")}>
            <Download className="mr-2 h-4 w-4" /> Sales by product (CSV)
          </Button>
        </div>
      </div>

      <AlertModal isOpen={confirm !== null} onClose={() => setConfirm(null)} onConfirm={remove} loading={deleting} />

      <DataTable
        columns={tableColumns}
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
