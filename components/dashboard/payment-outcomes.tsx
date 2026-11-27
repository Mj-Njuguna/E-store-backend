import { OUTCOME_LABELS, type OrderOutcome } from "@/lib/order-metrics";
import { formatNumber } from "@/lib/utils";
import { OUTCOME_STYLES } from "@/components/order-status";
import type { DashboardData } from "@/actions/get-dashboard-data";

const ORDER: OrderOutcome[] = ["paid", "failed", "awaiting", "not_completed"];

/**
 * Part-to-whole of M-Pesa checkout attempts: one segmented bar (2px surface
 * gaps between segments) plus a legend that carries icon, label and count,
 * so status is never colour alone.
 */
export const PaymentOutcomes = ({
  outcomes,
  total,
  failureReasons,
}: {
  outcomes: DashboardData["outcomes"];
  total: number;
  failureReasons: DashboardData["failureReasons"];
}) => {
  if (total === 0) {
    return (
      <p className="py-6 text-sm text-muted-foreground">
        No M-Pesa checkouts in this period. Outcomes appear once customers start paying.
      </p>
    );
  }

  const present = ORDER.filter((o) => outcomes[o] > 0);

  return (
    <div>
      <div className="flex h-4 w-full gap-[2px] bg-card" role="img" aria-label="Checkout outcomes. Counts are listed below.">
        {present.map((o) => (
          <div
            key={o}
            className={OUTCOME_STYLES[o].swatch}
            style={{ flexGrow: outcomes[o], flexBasis: 0 }}
            title={`${OUTCOME_LABELS[o]}: ${outcomes[o]}`}
          />
        ))}
      </div>

      <ul className="mt-4 grid grid-cols-1 gap-x-6 gap-y-2 sm:grid-cols-2">
        {ORDER.map((o) => {
          const { icon: Icon, iconClass } = OUTCOME_STYLES[o];
          const count = outcomes[o];
          return (
            <li key={o} className="flex items-center justify-between gap-2 text-sm">
              <span className="flex items-center gap-1.5">
                <Icon className={`h-4 w-4 ${iconClass}`} aria-hidden="true" />
                {OUTCOME_LABELS[o]}
              </span>
              <span className="tabular text-muted-foreground">
                {formatNumber(count)}
                <span className="ml-1.5 text-xs">({Math.round((count / total) * 100)}%)</span>
              </span>
            </li>
          );
        })}
      </ul>

      <div className="mt-5 border-t border-border pt-4">
        <h3 className="text-sm font-medium">Why payments failed</h3>
        {failureReasons.length === 0 ? (
          <p className="mt-1 text-sm text-muted-foreground">No failed payments in this period.</p>
        ) : (
          <ul className="mt-2 space-y-1.5">
            {failureReasons.map((r) => (
              <li key={r.reason} className="flex items-baseline justify-between gap-4 text-sm">
                <span className="text-muted-foreground">{r.reason}</span>
                <span className="tabular">{formatNumber(r.count)}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
};
