import prismadb from "@/lib/prismadb";
import { orderOutcome, orderValue } from "@/lib/order-metrics";

import { OrderColumn } from "./components/columns";
import { OrderClient } from "./components/client";

export const dynamic = "force-dynamic";

const OrdersPage = async ({
  params
}: {
  params: { storeId: string }
}) => {
  const orders = await prismadb.order.findMany({
    where: {
      storeId: params.storeId
    },
    include: {
      orderItems: {
        include: {
          product: { select: { id: true, name: true, price: true } }
        }
      }
    },
    orderBy: {
      createdAt: 'desc'
    }
  });

  const now = Date.now();

  const formattedOrders: OrderColumn[] = orders.map((order) => {
    const outcome = orderOutcome(order, now);
    return {
      id: order.id,
      createdAt: order.createdAt.toISOString(),
      products: order.orderItems
        .map((item) => (item.quantity > 1 ? `${item.product.name} x${item.quantity}` : item.product.name))
        .join(", "),
      units: order.orderItems.reduce((sum, item) => sum + (item.quantity || 1), 0),
      amount: orderValue(order),
      outcome,
      failureReason: outcome === "failed" ? order.paymentMessage : "",
      // The M-Pesa receipt number is stored in Order.address by the payment callback.
      receipt: outcome === "paid" ? order.address : "",
      phone: order.phone,
    };
  });

  return (
    <div className="mx-auto max-w-7xl space-y-4 p-4 sm:p-6 lg:p-8">
      <OrderClient data={formattedOrders} />
    </div>
  );
};

export default OrdersPage;
