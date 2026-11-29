"use client"

import Image from "next/image"
import { ColumnDef } from "@tanstack/react-table"

import { formatKes } from "@/lib/utils"

import { CellAction } from "./cell-action"

export type ProductColumn = {
  id: string
  name: string;
  imageUrl: string;
  /** Numeric KES, used for sorting and the price filter. */
  priceValue: number;
  categoryId: string;
  category: string;
  /** Who it's for: Male, Female, Kids or Unisex. */
  gender: string;
  sizeName: string;
  /** EU size value. */
  sizeValue: string;
  colorId: string;
  colorName: string;
  color: string;
  createdAt: string;
  isFeatured: boolean;
  isArchived: boolean;
}

export const columns: ColumnDef<ProductColumn>[] = [
  {
    accessorKey: "name",
    header: "Product",
    cell: ({ row }) => (
      <div className="flex min-w-[14rem] items-center gap-3">
        <span className="relative h-12 w-12 shrink-0 overflow-hidden border border-border bg-muted">
          {row.original.imageUrl && (
            <Image src={row.original.imageUrl} alt="" fill sizes="48px" className="object-cover" />
          )}
        </span>
        <span className="min-w-0">
          <span className="block truncate font-medium capitalize">{row.original.name}</span>
          <span className="block text-xs text-muted-foreground"><span className="capitalize">{row.original.category}</span>, {row.original.gender}</span>
        </span>
      </div>
    ),
  },
  {
    accessorKey: "sizeValue",
    header: "EU",
    cell: ({ row }) => (
      <div>
        <span className="wide tabular text-base font-black">{row.original.sizeValue}</span>
        <span className="block text-xs uppercase text-muted-foreground">{row.original.sizeName}</span>
      </div>
    ),
  },
  {
    accessorKey: "colorName",
    header: "Colour",
    cell: ({ row }) => (
      <span className="flex items-center gap-2 whitespace-nowrap">
        <span aria-hidden="true" className="h-4 w-4 shrink-0 rounded-full border border-foreground/20" style={{ backgroundColor: row.original.color }} />
        <span className="capitalize">{row.original.colorName}</span>
      </span>
    ),
  },
  {
    accessorKey: "priceValue",
    header: () => <span className="block text-right">Price</span>,
    cell: ({ row }) => <span className="tabular block whitespace-nowrap text-right font-medium">{formatKes(row.original.priceValue)}</span>,
  },
  {
    id: "status",
    header: "Status",
    cell: ({ row }) => (
      <span className="flex flex-wrap gap-1.5">
        {row.original.isArchived ? (
          <span className="border border-border px-2 py-0.5 text-xs text-muted-foreground">Archived</span>
        ) : (
          <span className="border border-status-good-text/40 px-2 py-0.5 text-xs text-status-good-text dark:border-status-good dark:text-status-good">For sale</span>
        )}
        {row.original.isFeatured && <span className="bg-brand px-2 py-0.5 text-xs font-medium text-brand-foreground">Featured</span>}
      </span>
    ),
  },
  {
    accessorKey: "createdAt",
    header: "Added",
    cell: ({ row }) => <span className="whitespace-nowrap text-muted-foreground">{row.original.createdAt}</span>,
  },
  {
    id: "actions",
    cell: ({ row }) => <CellAction data={row.original} />
  },
];
