"use client"

import { ColumnDef } from "@tanstack/react-table"

import { CellAction } from "./cell-action"

export type SizeColumn = {
  id: string
  name: string;
  value: string;
  createdAt: string;
  products?: number;
  pairs?: number;
}

const REGION_WORDS: Record<string, string> = { uk: "UK", us: "US", usa: "US", eu: "EU", mens: "Men's", womens: "Women's" };

/** "us mens 6" -> "US Men's 6" (same formatting the store uses). */
const displayName = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .map((word) => REGION_WORDS[word.toLowerCase()] ?? word)
    .join(" ");

export const columns: ColumnDef<SizeColumn>[] = [
  {
    accessorKey: "name",
    header: "Size on the box",
    cell: ({ row }) => <span className="font-medium">{displayName(row.original.name)}</span>,
  },
  {
    accessorKey: "value",
    header: "EU",
    cell: ({ row }) => <span className="wide tabular text-lg font-black">{row.original.value}</span>,
  },
  {
    accessorKey: "createdAt",
    header: "Added",
  },
  {
    id: "actions",
    cell: ({ row }) => <CellAction data={row.original} />
  },
];
