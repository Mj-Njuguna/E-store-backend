"use client";

import Link from "next/link";
import { useParams } from "next/navigation";

import { SetupHeader } from "@/components/setup-header";

import { CellAction } from "./cell-action";
import { ColorColumn } from "./columns";

/** Colours as swatches: the colour first, its name, and how many products use it. */
export const ColorsClient = ({ data }: { data: ColorColumn[] }) => {
  const params = useParams();
  const base = `/${params.storeId}/colors`;

  return (
    <>
      <SetupHeader
        title="Colours"
        description="The colour filter on the shop. Each swatch shows next to its name."
        addLabel="Add colour"
        addHref={`${base}/new`}
      />
      {data.length === 0 ? (
        <p className="border border-dashed border-border p-8 text-center text-muted-foreground">No colours yet.</p>
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {data.map((c) => (
            <li key={c.id} className="relative border border-border">
              <Link href={`${base}/${c.id}`} className="block">
                <span className="block h-24 border-b border-border" style={{ backgroundColor: c.value }} aria-hidden="true" />
                <span className="block px-3 py-2.5">
                  <span className="block font-semibold capitalize">{c.name}</span>
                  <span className="tabular block text-xs text-muted-foreground">
                    {c.value.toUpperCase()}, {c.products} {c.products === 1 ? "product" : "products"}
                  </span>
                </span>
              </Link>
              <div className="absolute right-1.5 top-1.5 bg-background/90">
                <CellAction data={c} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
};
