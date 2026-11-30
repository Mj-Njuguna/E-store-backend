"use client";

import { useAdminTemplate } from "@/components/admin-template";

import { Minus, Plus, Trash } from "lucide-react";
import type { Size } from "@prisma/client";
import { useFieldArray, useWatch, type Control, type UseFormRegister, type FieldErrors } from "react-hook-form";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn, formatKes } from "@/lib/utils";
import { compareSizes } from "@/lib/templates";

export type VariantRow = { sizeId: string; stock: number; price: string };
type FormShape = { variants: VariantRow[]; price: number };

const euOrder = (a: Size, b: Size) => compareSizes(a.value, b.value) || a.name.localeCompare(b.name);

/**
 * The sizes a product comes in: one row per size with how many pairs are in
 * stock and, optionally, a price for that size. A size at 0 shows as sold
 * out in the shop; the product is sold out when every size is at 0.
 */
export const SizeStockTable = ({
  control,
  register,
  errors,
  sizes,
  disabled,
}: {
  control: Control<FormShape>;
  register: UseFormRegister<FormShape>;
  errors: FieldErrors<FormShape>;
  sizes: Size[];
  disabled?: boolean;
}) => {
  const { template, w } = useAdminTemplate();
  const shoe = template.sizes.system === "shoe";
  const noun = shoe ? "size" : template.sizes.label.toLowerCase();
  const { fields, append, remove, update } = useFieldArray({ control, name: "variants" });
  const rows = useWatch({ control, name: "variants" }) ?? [];
  const basePrice = useWatch({ control, name: "price" });
  const ordered = [...sizes].sort(euOrder);
  const used = new Set(rows.map((r) => r.sizeId).filter(Boolean));
  const unused = ordered.filter((s) => !used.has(s.id));
  const totalPairs = rows.reduce((n, r) => n + (Number(r.stock) || 0), 0);
  const inStockSizes = rows.filter((r) => Number(r.stock) > 0).length;
  const tableError = (errors.variants as { message?: string; root?: { message?: string } } | undefined);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h3 className="text-lg font-bold">{shoe ? "Sizes" : `${template.sizes.label}s`} and stock</h3>
          <p className="text-sm text-muted-foreground">
            One row per {noun}. A {noun} at 0 shows as sold out; leave the price empty to use the product price.
          </p>
        </div>
        <p className="tabular text-sm font-medium" aria-live="polite">
          {inStockSizes} of {rows.length} {rows.length === 1 ? noun : `${noun}s`} in stock, {totalPairs} {totalPairs === 1 ? w.item : w.items}
        </p>
      </div>

      <div className="overflow-x-auto border border-border">
        <table className="w-full min-w-[34rem] text-sm">
          <thead className="border-b border-border bg-muted/40 text-left text-xs text-muted-foreground">
            <tr>
              <th scope="col" className="px-3 py-2 font-medium">Size</th>
              <th scope="col" className="px-3 py-2 font-medium">In stock</th>
              <th scope="col" className="px-3 py-2 font-medium">Own price (KSh)</th>
              <th scope="col" className="w-12 px-3 py-2"><span className="sr-only">Remove</span></th>
            </tr>
          </thead>
          <tbody>
            {fields.map((field, index) => {
              const row = rows[index] ?? field;
              const stock = Number(row.stock) || 0;
              const rowErrors = errors.variants?.[index];
              const options = ordered.filter((s) => s.id === row.sizeId || !used.has(s.id));
              return (
                <tr key={field.id} className={cn("border-b border-border last:border-b-0", stock === 0 && "bg-muted/30")}>
                  <td className="px-3 py-2 align-top">
                    <Select
                      disabled={disabled}
                      value={row.sizeId}
                      onValueChange={(value) => update(index, { ...row, sizeId: value })}
                    >
                      <SelectTrigger aria-label={`Size, row ${index + 1}`} className="w-40">
                        <SelectValue placeholder="Choose a size" />
                      </SelectTrigger>
                      <SelectContent>
                        {options.map((s) => (
                          <SelectItem key={s.id} value={s.id}>
                            {shoe ? <>EU {s.value} <span className="text-muted-foreground">({s.name})</span></> : s.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {rowErrors?.sizeId?.message && <p className="mt-1 text-xs text-destructive">{rowErrors.sizeId.message}</p>}
                  </td>
                  <td className="px-3 py-2 align-top">
                    <div className="flex items-center">
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        disabled={disabled || stock <= 0}
                        onClick={() => update(index, { ...row, stock: Math.max(0, stock - 1) })}
                        aria-label="One fewer"
                        className="h-9 w-9 shrink-0"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </Button>
                      <Input
                        type="number"
                        inputMode="numeric"
                        min={0}
                        step={1}
                        disabled={disabled}
                        aria-label={`${w.Items} in stock, row ${index + 1}`}
                        className="tabular mx-1 h-9 w-16 text-center"
                        {...register(`variants.${index}.stock`, { valueAsNumber: true })}
                      />
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        disabled={disabled}
                        onClick={() => update(index, { ...row, stock: stock + 1 })}
                        aria-label="One more"
                        className="h-9 w-9 shrink-0"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </Button>
                      {stock === 0 && <span className="ml-2 text-xs text-muted-foreground">Sold out</span>}
                    </div>
                    {rowErrors?.stock?.message && <p className="mt-1 text-xs text-destructive">{rowErrors.stock.message}</p>}
                  </td>
                  <td className="px-3 py-2 align-top">
                    <Input
                      type="number"
                      inputMode="decimal"
                      min={0}
                      step="any"
                      disabled={disabled}
                      placeholder={basePrice ? formatKes(Number(basePrice)) : "Product price"}
                      aria-label={`Own price for this size, row ${index + 1}`}
                      className="tabular h-9 w-36"
                      {...register(`variants.${index}.price`)}
                    />
                    {rowErrors?.price?.message && <p className="mt-1 text-xs text-destructive">{rowErrors.price.message}</p>}
                  </td>
                  <td className="px-3 py-2 align-top">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      disabled={disabled || fields.length === 1}
                      onClick={() => remove(index)}
                      aria-label="Remove this size"
                      className="h-9 w-9"
                    >
                      <Trash className="h-4 w-4" />
                    </Button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {(tableError?.message || tableError?.root?.message) && (
        <p className="text-sm text-destructive">{tableError?.message || tableError?.root?.message}</p>
      )}

      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant="outline"
          disabled={disabled || unused.length === 0}
          onClick={() => append({ sizeId: unused[0]?.id ?? "", stock: 1, price: "" })}
        >
          <Plus className="mr-2 h-4 w-4" /> Add size
        </Button>
        {unused.length > 1 && (
          <Button
            type="button"
            variant="ghost"
            disabled={disabled}
            onClick={() => unused.forEach((s) => append({ sizeId: s.id, stock: 0, price: "" }))}
          >
            Add every size ({unused.length} more)
          </Button>
        )}
      </div>
    </div>
  );
};
