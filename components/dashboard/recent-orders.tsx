import Link from "next/link";
import { format } from "date-fns";

import { formatKes } from "@/lib/utils";
import { OrderStatus } from "@/components/order-status";
import type { DashboardData } from "@/actions/get-dashboard-data";

export const RecentOrders = ({
  orders,
  storeId,
}: {
  orders: DashboardData["recentOrders"];
  storeId: string;
}) => {
  if (orders.length === 0) {
    return <p className="py-6 text-sm text-muted-foreground">No orders yet.</p>;
  }

  return (
    <div>
      <ul className="divide-y divide-border">
        {orders.map((order) => (
          <li key={order.id} className="flex items-center justify-between gap-4 py-2.5">
            <div className="min-w-0">
              <p className="truncate text-sm capitalize">
                {order.items.map((i) => (i.quantity > 1 ? `${i.name} x${i.quantity}` : i.name)).join(", ")}
              </p>
              <p className="text-xs text-muted-foreground">
                {format(new Date(order.createdAt), "d MMM yyyy, HH:mm")}
              </p>
            </div>
            <div className="flex shrink-0 flex-col items-end gap-0.5">
              <span className="text-sm font-medium tabular">{formatKes(order.value)}</span>
              <OrderStatus outcome={order.outcome} className="text-xs" />
            </div>
          </li>
        ))}
      </ul>
      <Link
        href={`/${storeId}/orders`}
        className="mt-3 inline-block text-sm underline underline-offset-4 hover:text-muted-foreground"
      >
        View all orders
      </Link>
    </div>
  );
};
