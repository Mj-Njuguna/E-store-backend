"use client";

import * as React from "react";
import { Search, X } from "lucide-react";

import { ActiveFilterChips, type ActiveChip } from "@/components/filters/active-filter-chips";
import { formatNumber } from "@/lib/utils";

interface FilterBarProps {
  search: string;
  onSearchChange: (value: string) => void;
  searchPlaceholder: string;
  /** Filter buttons (MultiSelectFilter, price, presets…). */
  children?: React.ReactNode;
  /** Right-aligned controls such as a sort select. */
  trailing?: React.ReactNode;
  chips: ActiveChip[];
  onClearAll: () => void;
  shown: number;
  total: number;
  noun: [singular: string, plural: string];
}

/**
 * Search, filter buttons, active-filter chips and a result count, in one bar
 * above a table. Every list page uses the same arrangement.
 */
export function FilterBar({
  search,
  onSearchChange,
  searchPlaceholder,
  children,
  trailing,
  chips,
  onClearAll,
  shown,
  total,
  noun,
}: FilterBarProps) {
  return (
    <div className="space-y-3 border border-border bg-card p-3">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <label className="relative block lg:w-72">
          <span className="sr-only">{searchPlaceholder}</span>
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <input
            type="search"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={searchPlaceholder}
            className="h-9 w-full border border-input bg-background pl-8 pr-8 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-search-cancel-button]:hidden"
          />
          {search && (
            <button
              type="button"
              onClick={() => onSearchChange("")}
              aria-label="Clear search"
              className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </label>
        <div className="flex flex-wrap items-center gap-2">{children}</div>
        {trailing && <div className="flex items-center gap-2 lg:ml-auto">{trailing}</div>}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <ActiveFilterChips chips={chips} onClearAll={onClearAll} />
        <p className="tabular ml-auto text-sm text-muted-foreground" aria-live="polite">
          {shown === total
            ? `${formatNumber(total)} ${total === 1 ? noun[0] : noun[1]}`
            : `${formatNumber(shown)} of ${formatNumber(total)} ${total === 1 ? noun[0] : noun[1]}`}
        </p>
      </div>
    </div>
  );
}
