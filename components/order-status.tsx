import { CheckCircle2, Clock, MinusCircle, XCircle } from "lucide-react";

import { cn } from "@/lib/utils";
import { OUTCOME_LABELS, type OrderOutcome } from "@/lib/order-metrics";

export const OUTCOME_STYLES: Record<
  OrderOutcome,
  { icon: typeof CheckCircle2; swatch: string; iconClass: string }
> = {
  paid: { icon: CheckCircle2, swatch: "bg-status-good", iconClass: "text-status-good" },
  failed: { icon: XCircle, swatch: "bg-status-critical", iconClass: "text-status-critical" },
  awaiting: { icon: Clock, swatch: "bg-status-warning", iconClass: "text-status-warning" },
  not_completed: {
    icon: MinusCircle,
    swatch: "bg-muted-foreground/40",
    iconClass: "text-muted-foreground",
  },
};

/** Payment status: icon + label, so colour never carries the meaning alone. */
export const OrderStatus = ({
  outcome,
  className,
}: {
  outcome: OrderOutcome;
  className?: string;
}) => {
  const { icon: Icon, iconClass } = OUTCOME_STYLES[outcome];
  return (
    <span className={cn("inline-flex items-center gap-1.5 whitespace-nowrap text-sm", className)}>
      <Icon className={cn("h-4 w-4 shrink-0", iconClass)} aria-hidden="true" />
      {OUTCOME_LABELS[outcome]}
    </span>
  );
};
