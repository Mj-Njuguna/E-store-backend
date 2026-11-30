"use client"

import Image from "next/image"
import { ColumnDef } from "@tanstack/react-table"

import { cn, formatKes } from "@/lib/utils"

/** At or below this many pairs in total, a product is flagged as low stock. */
export const LOW_STOCK = 3;

import { CellAction } from "./cell-action"
import { capitalize, type ShopTemplate } from "@/lib/templates";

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
  /** Sizes with stock, EU order. */
  sizes: { value: string; name: string; stock: number }[];
  /** Pairs in stock across all sizes. */
  totalStock: number;
  colorId: string;
  colorName: string;
  color: string;
  createdAt: string;
  isFeatured: boolean;
  isArchived: boolean;
}

/** Columns in the shop's words: EU sizes and pairs for sneakers, sizes and pieces for clothing. */
export const makeColumns = (template: ShopTemplate): ColumnDef<ProductColumn>[] => [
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
    id: "sizes",
    header: template.sizes.system === "shoe" ? "EU sizes in stock" : `${template.sizes.label}s in stock`,
    cell: ({ row }) => (
      <ul className="flex min-w-[9rem] max-w-[16rem] flex-wrap gap-1" aria-label="Sizes and stock">
        {row.original.sizes.map((s) => (
          <li
            key={s.value}
            title={`${template.sizes.system === "shoe" ? `EU ${s.value} (${s.name})` : s.name}: ${s.stock} in stock`}
            className={cn(
              "tabular flex items-baseline gap-1 border px-1.5 py-0.5 text-xs",
              s.stock > 0 ? "border-foreground/40" : "border-border text-muted-foreground line-through"
            )}
          >
            <span className="font-bold">{template.sizes.system === "shoe" ? s.value : s.name}</span>
            <span className="text-muted-foreground">{s.stock}</span>
          </li>
        ))}
      </ul>
    ),
  },
  {
    accessorKey: "totalStock",
    header: () => <span className="block text-right">{capitalize(template.words.items)}</span>,
    cell: ({ row }) => <span className="tabular block text-right font-medium">{row.original.totalStock}</span>,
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
          <span className="border border-border px-2 py-0.5 text-xs text-muted-foreground">Hidden</span>
        ) : row.original.totalStock === 0 ? (
          <span className="border border-foreground px-2 py-0.5 text-xs font-medium">Sold out</span>
        ) : (
          <>
            <span className="border border-status-good-text/40 px-2 py-0.5 text-xs text-status-good-text dark:border-status-good dark:text-status-good">For sale</span>
            {row.original.totalStock <= LOW_STOCK && <span className="border border-brand px-2 py-0.5 text-xs">Low stock</span>}
          </>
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
