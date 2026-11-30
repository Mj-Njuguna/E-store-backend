"use client";

import { useState } from "react";
import axios from "axios";
import Link from "next/link";
import { toast } from "react-hot-toast";
import { useParams, useRouter } from "next/navigation";
import { Plus } from "lucide-react";

import { SetupHeader } from "@/components/setup-header";
import { Button } from "@/components/ui/button";
import { capitalize, compareSizes, type SizeSystem } from "@/lib/templates";

import { CellAction } from "./cell-action";
import { SizeColumn } from "./columns";

/** "uk 5" -> "UK 5", "us mens 6" -> "US mens 6": the region code in capitals. */
const localSizeLabel = (name: string) => name.replace(/^([a-z]{2,3})(?=\s|\d|$)/i, (m) => m.toUpperCase());

/**
 * The size chart and how much stock each size holds. Shoe shops see EU large
 * with the local size beside it; other shops see the size as printed on the
 * tag, and can add their template's usual sizes in one click.
 */
export const SizesClient = ({
  data,
  system,
  label,
  items,
  presets,
}: {
  data: SizeColumn[];
  system: SizeSystem;
  /** "EU size", "Size" or "Option". */
  label: string;
  /** "pairs", "pieces", "items". */
  items: string;
  presets: string[];
}) => {
  const params = useParams();
  const router = useRouter();
  const [adding, setAdding] = useState(false);
  const base = `/${params.storeId}/sizes`;
  const most = Math.max(1, ...data.map((s) => s.pairs ?? 0));
  const shoe = system === "shoe";
  const noun = shoe ? "size" : label.toLowerCase();
  const plural = `${noun}s`;
  const have = new Set(data.map((s) => s.value.trim().toUpperCase()));
  const missing = presets.filter((p) => !have.has(p.toUpperCase()));

  // Adds the template's usual sizes this shop doesn't have yet, one request each.
  const addPresets = async () => {
    try {
      setAdding(true);
      for (const value of missing) await axios.post(`/api/${params.storeId}/sizes`, { name: value, value });
      router.refresh();
      toast.success(`Added ${missing.length} ${missing.length === 1 ? noun : plural}.`);
    } catch {
      router.refresh();
      toast.error(`Some ${plural} couldn't be added. Try again.`);
    } finally {
      setAdding(false);
    }
  };

  return (
    <>
      <SetupHeader
        title={capitalize(plural)}
        description={
          shoe
            ? "Your size chart, in EU order. Shoppers pick by EU size; the local size shows beside it."
            : `The ${plural} your ${items} come in, as printed on the tag. Each product sets its stock per ${noun}.`
        }
        addLabel={`Add ${noun}`}
        addHref={`${base}/new`}
      />
      {!shoe && missing.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 border border-border p-4 text-sm">
          <p>
            <span className="font-semibold">Usual {plural}:</span>{" "}
            <span className="text-muted-foreground">{[...missing].sort(compareSizes).join(", ")}</span>
          </p>
          <Button type="button" variant="outline" onClick={addPresets} disabled={adding}>
            <Plus className="mr-2 h-4 w-4" aria-hidden="true" />
            {adding ? "Adding…" : data.length === 0 ? `Add these ${plural}` : `Add the missing ${missing.length}`}
          </Button>
        </div>
      )}
      {data.length === 0 ? (
        <p className="border border-dashed border-border p-8 text-center text-muted-foreground">
          {shoe ? "No sizes yet. Add the EU sizes you sell." : `No ${plural} yet. Add the ones your ${items} come in.`}
        </p>
      ) : (
        <div className="overflow-x-auto border border-border">
          <table className={shoe ? "w-full min-w-[36rem] text-sm" : "w-full min-w-[28rem] text-sm"}>
            <thead className="bg-muted/50 text-left text-xs text-muted-foreground">
              <tr>
                <th scope="col" className="px-4 py-2.5 font-medium">{shoe ? "EU" : label}</th>
                {shoe && <th scope="col" className="px-4 py-2.5 font-medium">Local size</th>}
                <th scope="col" className="px-4 py-2.5 font-medium">Products</th>
                <th scope="col" className="px-4 py-2.5 font-medium">{capitalize(items)} in stock</th>
                <th scope="col" className="w-1/4 px-4 py-2.5 font-medium"><span className="sr-only">Stock compared with other {plural}</span></th>
                <th scope="col" className="px-4 py-2.5"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {data.map((s) => (
                <tr key={s.id} className="border-t border-border">
                  <td className="px-4 py-2.5">
                    <Link href={`${base}/${s.id}`} className="wide tabular text-xl font-black hover:underline">{shoe ? s.value : s.name}</Link>
                  </td>
                  {shoe && <td className="px-4 py-2.5">{localSizeLabel(s.name)}</td>}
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
      <p className="text-xs text-muted-foreground">
        A {noun} a product uses can&apos;t be deleted. Set its stock to 0 in the product instead.
      </p>
    </>
  );
};
