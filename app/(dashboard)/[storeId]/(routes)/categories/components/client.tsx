"use client";

import { useAdminTemplate } from "@/components/admin-template";

import Image from "next/image";
import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { useParams } from "next/navigation";

import { SetupHeader, Stat } from "@/components/setup-header";

import { CellAction } from "./cell-action";
import { CategoryColumn } from "./columns";

/** Brands (or categories): each with its banner, what it holds, and where it is on the shop. */
export const CategoriesClient = ({ data, totalProducts }: { data: CategoryColumn[]; totalProducts: number }) => {
  const params = useParams();
  const { w } = useAdminTemplate();
  const base = `/${params.storeId}/categories`;

  return (
    <>
      <SetupHeader
        title={w.Groups}
        description={`What shoppers browse by in the ${w.Group} menu. ${data.length} ${data.length === 1 ? w.group : w.groups}, ${totalProducts} ${totalProducts === 1 ? "product" : "products"} for sale.`}
        addLabel={`Add ${w.group}`}
        addHref={`${base}/new`}
      />
      {data.length === 0 ? (
        <p className="border border-dashed border-border p-8 text-center text-muted-foreground">No {w.groups} yet. Add one, then give your products a {w.group}.</p>
      ) : (
        <ul className="border border-border">
          {data.map((b) => (
            <li
              key={b.id}
              className="grid grid-cols-[6rem_minmax(0,1fr)_auto] items-center gap-4 border-b border-border p-3 last:border-b-0 sm:grid-cols-[10rem_minmax(0,1fr)_7rem_8rem_auto] sm:gap-5 sm:px-4"
            >
              <Link href={`${base}/${b.id}`} className="relative block aspect-[3/1] overflow-hidden border border-border bg-muted">
                {b.billboardImage && <Image src={b.billboardImage} alt="" fill sizes="160px" className="object-cover" />}
                {b.hasVideo && <span className="absolute bottom-1 left-1 bg-background px-1.5 text-[0.6875rem] font-bold">Video</span>}
              </Link>
              <div className="min-w-0">
                <Link href={`${base}/${b.id}`} className="wide block truncate text-lg font-black capitalize hover:underline">
                  {b.name}
                </Link>
                <p className="truncate text-xs text-muted-foreground">Banner: {b.billboardLabel || "untitled"}</p>
                <p className="mt-1 text-xs text-muted-foreground sm:hidden">
                  {b.products} products, {b.pairs} {w.items} in stock
                </p>
              </div>
              <div className="hidden sm:block"><Stat label="Products" value={b.products ?? 0} /></div>
              <div className="hidden sm:block">
                <Stat label={`${w.Items} in stock`} value={b.pairs ?? 0} note={(b.products ?? 0) > 0 && b.pairs === 0 ? "All sold out" : undefined} />
              </div>
              <div className="flex items-center justify-end gap-2">
                {b.shopUrl && (
                  <a
                    href={b.shopUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hidden items-center gap-1 text-sm font-medium hover:underline md:inline-flex"
                  >
                    View on shop <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                )}
                <CellAction data={b} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
};
