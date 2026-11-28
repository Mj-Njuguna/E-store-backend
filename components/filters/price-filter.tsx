"use client";

import * as React from "react";
import { ChevronDown } from "lucide-react";

import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn, formatKes } from "@/lib/utils";

interface PriceFilterProps {
  min?: number;
  max?: number;
  bounds: { min: number; max: number };
  onChange: (range: { min?: number; max?: number }) => void;
}

/** KES min/max range in a popover; applies on "Apply" or Enter. */
export function PriceFilter({ min, max, bounds, onChange }: PriceFilterProps) {
  const [open, setOpen] = React.useState(false);
  const [draftMin, setDraftMin] = React.useState(min?.toString() ?? "");
  const [draftMax, setDraftMax] = React.useState(max?.toString() ?? "");
  const active = min !== undefined || max !== undefined;

  React.useEffect(() => {
    if (open) {
      setDraftMin(min?.toString() ?? "");
      setDraftMax(max?.toString() ?? "");
    }
  }, [open, min, max]);

  const parse = (v: string) => (v.trim() === "" || !Number.isFinite(Number(v)) ? undefined : Math.max(0, Number(v)));

  const apply = (e?: React.FormEvent) => {
    e?.preventDefault();
    let lo = parse(draftMin);
    let hi = parse(draftMax);
    if (lo !== undefined && hi !== undefined && lo > hi) [lo, hi] = [hi, lo];
    onChange({ min: lo, max: hi });
    setOpen(false);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        className={cn(
          "inline-flex h-9 items-center gap-2 border px-3 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          active ? "border-foreground bg-foreground text-background" : "border-border bg-card hover:border-foreground"
        )}
      >
        Price
        <ChevronDown className="h-3.5 w-3.5 opacity-70" aria-hidden="true" />
      </PopoverTrigger>
      <PopoverContent align="start" className="w-72 p-3">
        <form onSubmit={apply} className="space-y-3">
          <p className="text-xs text-muted-foreground tabular">
            Range in this list: {formatKes(bounds.min)} to {formatKes(bounds.max)}
          </p>
          <div className="grid grid-cols-2 gap-2">
            <label className="text-xs font-medium">
              Min (KES)
              <input
                inputMode="decimal"
                value={draftMin}
                onChange={(e) => setDraftMin(e.target.value)}
                placeholder={String(Math.floor(bounds.min))}
                className="tabular mt-1 h-9 w-full border border-input bg-background px-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            </label>
            <label className="text-xs font-medium">
              Max (KES)
              <input
                inputMode="decimal"
                value={draftMax}
                onChange={(e) => setDraftMax(e.target.value)}
                placeholder={String(Math.ceil(bounds.max))}
                className="tabular mt-1 h-9 w-full border border-input bg-background px-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            </label>
          </div>
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => {
                onChange({});
                setOpen(false);
              }}
              className="text-sm underline-offset-4 hover:underline"
            >
              Clear
            </button>
            <button type="submit" className="h-9 bg-primary px-4 text-sm font-medium text-primary-foreground hover:opacity-90">
              Apply
            </button>
          </div>
        </form>
      </PopoverContent>
    </Popover>
  );
}
