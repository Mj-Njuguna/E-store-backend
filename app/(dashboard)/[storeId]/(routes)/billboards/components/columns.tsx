"use client"

import Image from "next/image"
import { ColumnDef } from "@tanstack/react-table"

import { CellAction } from "./cell-action"

export type BillboardColumn = {
  id: string
  label: string;
  imageUrl: string;
  createdAt: string;
  hasVideo?: boolean;
  usedBy?: string[];
}

export const columns: ColumnDef<BillboardColumn>[] = [
  {
    accessorKey: "imageUrl",
    header: "Banner",
    cell: ({ row }) => (
      <span className="relative block h-12 w-36 overflow-hidden border border-border bg-muted">
        {row.original.imageUrl && (
          <Image src={row.original.imageUrl} alt="" fill sizes="144px" className="object-cover" />
        )}
      </span>
    ),
  },
  {
    accessorKey: "label",
    header: "Name",
    cell: ({ row }) =>
      row.original.label ? (
        <span className="font-medium">{row.original.label}</span>
      ) : (
        <span className="text-muted-foreground">Untitled</span>
      ),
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
