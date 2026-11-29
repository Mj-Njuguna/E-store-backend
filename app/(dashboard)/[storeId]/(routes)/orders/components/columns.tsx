"use client"

import { ColumnDef } from "@tanstack/react-table"
import { format } from "date-fns"

import { OrderStatus } from "@/components/order-status"
import type { OrderOutcome } from "@/lib/order-metrics"
import { formatKes } from "@/lib/utils"
import Link from "next/link"
import { useParams } from "next/navigation"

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
  /** Fulfilment label ("To pack", "On its way"...); "" before payment. */
  fulfillment: string;
  delivery: string;
  /** Short order number shoppers see ("AE886C"). */
  ref: string;
  deliveryFee: number;
  lines: { name: string; brand: string; size: string; quantity: number; unitPrice: number }[];
  /** Never paid and past the payment timeout: safe to delete. */
  deletable: boolean;
}

/** Items link to the order's page. */
const OrderLink = ({ id, children }: { id: string; children: React.ReactNode }) => {
  const params = useParams();
  return <Link href={`/${params.storeId}/orders/${id}`} className="hover:underline">{children}</Link>;
};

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
        <p className="capitalize"><OrderLink id={row.original.id}>{row.original.products || "No items"}</OrderLink></p>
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
    accessorKey: "fulfillment",
    header: "Fulfilment",
    cell: ({ row }) =>
      row.original.fulfillment ? (
        <div>
          <span className={row.original.fulfillment === "To pack" ? "bg-brand px-2 py-0.5 text-xs font-semibold text-brand-foreground" : "border border-border px-2 py-0.5 text-xs"}>
            {row.original.fulfillment}
          </span>
          {row.original.delivery && <p className="mt-1 text-xs text-muted-foreground">{row.original.delivery}</p>}
        </div>
      ) : (
        <span className="text-xs text-muted-foreground">-</span>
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
