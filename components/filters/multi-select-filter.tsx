"use client";

import * as React from "react";
import { Check, ChevronDown } from "lucide-react";

import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn, formatNumber } from "@/lib/utils";

export type FilterOption = {
  value: string;
  label: string;
  count?: number;
  /** Optional leading visual, e.g. a colour swatch or thumbnail. */
  swatch?: React.ReactNode;
};

interface MultiSelectFilterProps {
  label: string;
  options: FilterOption[];
  selected: string[];
  onChange: (next: string[]) => void;
  /** Show a search box inside the popover when there are many options. */
  searchable?: boolean;
}

/**
 * A filter button that opens a checklist. OR within the list; the button
 * shows how many values are selected. Options with a count of 0 stay visible
 * but muted, so a selection never disappears.
 */
export function MultiSelectFilter({ label, options, selected, onChange, searchable }: MultiSelectFilterProps) {
  const [query, setQuery] = React.useState("");
  const active = selected.length > 0;
  const shown = query
    ? options.filter((o) => o.label.toLowerCase().includes(query.toLowerCase()))
    : options;

  const toggle = (value: string) =>
    onChange(selected.includes(value) ? selected.filter((v) => v !== value) : [...selected, value]);

  return (
    <Popover>
      <PopoverTrigger
        className={cn(
          "inline-flex h-9 items-center gap-2 border px-3 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          active ? "border-foreground bg-foreground text-background" : "border-border bg-card hover:border-foreground"
        )}
      >
        {label}
        {active && (
          <span className="tabular inline-flex h-5 min-w-[1.25rem] items-center justify-center bg-brand px-1 text-xs font-semibold text-brand-foreground">
            {selected.length}
          </span>
        )}
        <ChevronDown className="h-3.5 w-3.5 opacity-70" aria-hidden="true" />
      </PopoverTrigger>
      <PopoverContent align="start" className="w-64 p-0">
        {searchable && options.length > 6 && (
          <div className="border-b border-border p-2">
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={`Search ${label.toLowerCase()}`}
              aria-label={`Search ${label.toLowerCase()}`}
              className="h-8 w-full border border-input bg-background px-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </div>
        )}
        <ul role="listbox" aria-multiselectable="true" aria-label={label} className="max-h-72 overflow-y-auto py-1">
          {shown.map((option) => {
            const checked = selected.includes(option.value);
            const empty = option.count === 0 && !checked;
            return (
              <li key={option.value} role="option" aria-selected={checked}>
                <button
                  type="button"
                  onClick={() => toggle(option.value)}
                  className={cn(
                    "flex w-full items-center gap-3 px-3 py-2 text-left text-sm hover:bg-accent focus-visible:bg-accent focus-visible:outline-none",
                    empty && "text-muted-foreground"
                  )}
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      "flex h-4 w-4 shrink-0 items-center justify-center border",
                      checked ? "border-foreground bg-foreground text-background" : "border-input"
                    )}
                  >
                    {checked && <Check className="h-3 w-3" />}
                  </span>
                  {option.swatch}
                  <span className="min-w-0 flex-1 truncate capitalize">{option.label}</span>
                  {option.count !== undefined && (
                    <span className="tabular text-xs text-muted-foreground">{formatNumber(option.count)}</span>
                  )}
                </button>
              </li>
            );
          })}
          {shown.length === 0 && <li className="px-3 py-3 text-sm text-muted-foreground">No matches.</li>}
        </ul>
        {active && (
          <div className="border-t border-border p-2">
            <button type="button" onClick={() => onChange([])} className="text-sm underline-offset-4 hover:underline">
              Clear {label.toLowerCase()}
            </button>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}
