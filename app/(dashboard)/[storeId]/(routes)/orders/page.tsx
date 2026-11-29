import prismadb from "@/lib/prismadb";
import { PENDING_TIMEOUT_MS, orderOutcome, orderValue } from "@/lib/order-metrics";
import { orderRef } from "@/lib/shopper-orders";
import { FULFILLMENT_LABELS, type Fulfillment } from "@/lib/delivery";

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
          product: { select: { id: true, name: true, price: true, category: { select: { name: true } } } }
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
        .map((item) => {
          const name = item.sizeLabel ? `${item.product.name} (${item.sizeLabel})` : item.product.name;
          return item.quantity > 1 ? `${name} x${item.quantity}` : name;
        })
        .join(", "),
      units: order.orderItems.reduce((sum, item) => sum + (item.quantity || 1), 0),
      amount: orderValue(order),
      outcome,
      failureReason: outcome === "failed" ? order.paymentMessage : "",
      // The M-Pesa receipt: its own field now; older orders kept it in Order.address.
      receipt: outcome === "paid" ? order.mpesaReceipt || order.address : "",
      phone: order.phone,
      fulfillment: order.fulfillment ? FULFILLMENT_LABELS[order.fulfillment as Fulfillment] ?? "" : "",
      delivery: order.deliveryLabel,
      ref: orderRef(order.id),
      deliveryFee: order.deliveryFee,
      lines: order.orderItems.map((item) => ({
        name: item.product.name,
        brand: item.product.category?.name ?? "",
        size: item.sizeLabel,
        quantity: item.quantity || 1,
        unitPrice: Number(item.price ?? item.product.price),
      })),
      deletable: (outcome === "failed" || outcome === "not_completed") && now - order.createdAt.getTime() >= PENDING_TIMEOUT_MS,
    };
  });

  return (
    <div className="mx-auto max-w-7xl space-y-4 p-4 sm:p-6 lg:p-8">
      <OrderClient data={formattedOrders} />
    </div>
  );
};

export default OrdersPage;
