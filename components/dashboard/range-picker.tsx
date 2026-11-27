import Link from "next/link";

import { cn } from "@/lib/utils";
import { RANGE_KEYS, RANGE_LABELS, type RangeKey } from "@/actions/get-dashboard-data";

const SHORT_LABELS: Record<RangeKey, string> = {
  "7d": "7 days",
  "30d": "30 days",
  "90d": "90 days",
  "12m": "12 months",
};

/** Date range for everything on the page. Links, so the range is shareable and works without JS. */
export const RangePicker = ({ storeId, value }: { storeId: string; value: RangeKey }) => (
  <nav aria-label="Report period" className="flex border border-border bg-card">
    {RANGE_KEYS.map((key) => {
      const active = key === value;
      return (
        <Link
          key={key}
          href={`/${storeId}?range=${key}`}
          aria-current={active ? "page" : undefined}
          title={RANGE_LABELS[key]}
          scroll={false}
          className={cn(
            "px-3 py-1.5 text-sm transition-colors border-r border-border last:border-r-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
            active
              ? "bg-primary text-primary-foreground font-medium"
              : "text-muted-foreground hover:bg-accent hover:text-foreground"
          )}
        >
          {SHORT_LABELS[key]}
        </Link>
      );
    })}
  </nav>
);
