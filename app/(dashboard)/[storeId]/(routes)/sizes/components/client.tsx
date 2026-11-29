"use client";

import Link from "next/link";
import { useParams } from "next/navigation";

import { SetupHeader } from "@/components/setup-header";

import { CellAction } from "./cell-action";
import { SizeColumn } from "./columns";

/** "uk 5" -> "UK 5", "us mens 6" -> "US mens 6": the region code in capitals. */
const localSizeLabel = (name: string) => name.replace(/^([a-z]{2,3})(?=\s|\d|$)/i, (m) => m.toUpperCase());

/** The size chart: EU large, the local size, and how much stock each size holds. */
export const SizesClient = ({ data }: { data: SizeColumn[] }) => {
  const params = useParams();
  const base = `/${params.storeId}/sizes`;
  const most = Math.max(1, ...data.map((s) => s.pairs ?? 0));

  return (
    <>
      <SetupHeader
        title="Sizes"
        description="Your size chart, in EU order. Shoppers pick by EU size; the local size shows beside it."
        addLabel="Add size"
        addHref={`${base}/new`}
      />
      {data.length === 0 ? (
        <p className="border border-dashed border-border p-8 text-center text-muted-foreground">No sizes yet. Add the EU sizes you sell.</p>
      ) : (
        <div className="overflow-x-auto border border-border">
          <table className="w-full min-w-[36rem] text-sm">
            <thead className="bg-muted/50 text-left text-xs text-muted-foreground">
              <tr>
                <th scope="col" className="px-4 py-2.5 font-medium">EU</th>
                <th scope="col" className="px-4 py-2.5 font-medium">Local size</th>
                <th scope="col" className="px-4 py-2.5 font-medium">Products</th>
                <th scope="col" className="px-4 py-2.5 font-medium">Pairs in stock</th>
                <th scope="col" className="w-1/4 px-4 py-2.5 font-medium"><span className="sr-only">Stock compared with other sizes</span></th>
                <th scope="col" className="px-4 py-2.5"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {data.map((s) => (
                <tr key={s.id} className="border-t border-border">
                  <td className="px-4 py-2.5">
                    <Link href={`${base}/${s.id}`} className="wide tabular text-xl font-black hover:underline">{s.value}</Link>
                  </td>
                  <td className="px-4 py-2.5">{localSizeLabel(s.name)}</td>
                  <td className="tabular px-4 py-2.5">{s.products}</td>
                  <td className="tabular px-4 py-2.5 font-semibold">{s.pairs}</td>
                  <td className="px-4 py-2.5">
                    <div className="h-2 bg-muted" aria-hidden="true">
                      <div className="h-full bg-brand" style={{ width: `${((s.pairs ?? 0) / most) * 100}%` }} />
                    </div>
                  </td>
                  <td className="px-4 py-2.5 text-right"><CellAction data={s} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="text-xs text-muted-foreground">A size a product uses can&apos;t be deleted. Set its stock to 0 in the product instead.</p>
    </>
  );
};
