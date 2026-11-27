"use client"

import { ColumnDef } from "@tanstack/react-table"
import { format } from "date-fns"

import { OrderStatus } from "@/components/order-status"
import type { OrderOutcome } from "@/lib/order-metrics"
import { formatKes } from "@/lib/utils"

export type OrderColumn = {
  id: string;
  createdAt: string;
  products: string;
  units: number;
  amount: number;
  outcome: OrderOutcome;
  failureReason: string;
  receipt: string;
  phone: string;
}

export const columns: ColumnDef<OrderColumn>[] = [
  {
    accessorKey: "createdAt",
    header: "Date",
    cell: ({ row }) => {
      const date = new Date(row.original.createdAt);
      return (
        <div className="whitespace-nowrap">
          <p>{format(date, "d MMM yyyy")}</p>
          <p className="text-xs text-muted-foreground tabular">{format(date, "HH:mm")}</p>
        </div>
      );
    },
  },
  {
    accessorKey: "products",
    header: "Items",
    cell: ({ row }) => (
      <div className="max-w-[22rem]">
        <p className="capitalize">{row.original.products || "No items"}</p>
        <p className="text-xs text-muted-foreground tabular">
          {row.original.units} {row.original.units === 1 ? "item" : "items"}
        </p>
      </div>
    ),
  },
  {
    accessorKey: "amount",
    header: () => <span className="block text-right">Amount</span>,
    cell: ({ row }) => (
      <span className="block whitespace-nowrap text-right font-medium tabular">
        {formatKes(row.original.amount)}
      </span>
    ),
  },
  {
    accessorKey: "outcome",
    header: "Payment",
    filterFn: (row, id, value) => !value || row.getValue(id) === value,
    cell: ({ row }) => (
      <div className="max-w-[16rem]">
        <OrderStatus outcome={row.original.outcome} />
        {row.original.failureReason && (
          <p className="mt-0.5 text-xs text-muted-foreground">{row.original.failureReason}</p>
        )}
      </div>
    ),
  },
  {
    accessorKey: "receipt",
    header: "M-Pesa receipt",
    cell: ({ row }) =>
      row.original.receipt ? (
        <span className="font-medium tabular">{row.original.receipt}</span>
      ) : (
        <span className="text-muted-foreground">None</span>
      ),
  },
  {
    accessorKey: "phone",
    header: "Phone",
    cell: ({ row }) =>
      row.original.phone ? (
        <span className="whitespace-nowrap tabular">{row.original.phone}</span>
      ) : (
        <span className="text-muted-foreground">None</span>
      ),
  },
];
