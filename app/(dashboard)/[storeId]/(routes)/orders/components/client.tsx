"use client";

import { useMemo, useState } from "react";

import { DataTable } from "@/components/ui/data-table";
import { Heading } from "@/components/ui/heading";
import { OUTCOME_LABELS, type OrderOutcome } from "@/lib/order-metrics";
import { cn, formatNumber } from "@/lib/utils";

import { columns, OrderColumn } from "./columns";

interface OrderClientProps {
  data: OrderColumn[];
}

const FILTERS: (OrderOutcome | "all")[] = ["all", "paid", "failed", "awaiting", "not_completed"];

export const OrderClient: React.FC<OrderClientProps> = ({
  data
}) => {
  const [status, setStatus] = useState<OrderOutcome | "all">("all");

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: data.length };
    for (const order of data) c[order.outcome] = (c[order.outcome] ?? 0) + 1;
    return c;
  }, [data]);

  const visible = useMemo(
    () => (status === "all" ? data : data.filter((order) => order.outcome === status)),
    [data, status]
  );

  return (
    <>
      <Heading
        title="Orders"
        description="Every checkout, newest first. Paid orders show their M-Pesa receipt."
      />
      <div role="group" aria-label="Filter by payment status" className="flex flex-wrap border border-border bg-card">
        {FILTERS.map((key) => {
          const active = key === status;
          return (
            <button
              key={key}
              type="button"
              onClick={() => setStatus(key)}
              aria-pressed={active}
              className={cn(
                "flex items-center gap-2 border-r border-border px-3 py-2 text-sm transition-colors last:border-r-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
                active
                  ? "bg-primary text-primary-foreground font-medium"
                  : "text-muted-foreground hover:bg-accent hover:text-foreground"
              )}
            >
              {key === "all" ? "All" : OUTCOME_LABELS[key]}
              <span className="tabular text-xs opacity-80">{formatNumber(counts[key] ?? 0)}</span>
            </button>
          );
        })}
      </div>
      <DataTable
        searchKey="products"
        searchPlaceholder="Search by item"
        columns={columns}
        data={visible}
        emptyText={
          status === "all"
            ? "No orders yet. They appear here as soon as a customer checks out."
            : `No orders with status "${OUTCOME_LABELS[status]}".`
        }
      />
    </>
  );
};
