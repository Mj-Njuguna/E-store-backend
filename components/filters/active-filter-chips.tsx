"use client";

import { X } from "lucide-react";

export type ActiveChip = { key: string; label: string; onRemove: () => void };

/** One removable chip per active filter value, plus "Clear all". */
export function ActiveFilterChips({ chips, onClearAll }: { chips: ActiveChip[]; onClearAll: () => void }) {
  if (chips.length === 0) return null;

  return (
    <div className="flex flex-wrap items-center gap-2" aria-label="Active filters">
      {chips.map((chip) => (
        <button
          key={chip.key}
          type="button"
          onClick={chip.onRemove}
          aria-label={`Remove filter ${chip.label}`}
          className="inline-flex h-7 items-center gap-1.5 rounded-full border border-foreground bg-card pl-3 pr-2 text-xs font-medium hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span className="capitalize">{chip.label}</span>
          <X className="h-3 w-3" aria-hidden="true" />
        </button>
      ))}
      <button type="button" onClick={onClearAll} className="ml-1 text-xs font-medium underline-offset-4 hover:underline">
        Clear all
      </button>
    </div>
  );
}
