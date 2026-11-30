import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { auth } from "@clerk/nextjs";

import { OrderStatus } from "@/components/order-status";
import prismadb from "@/lib/prismadb";
import { getStoreTemplate } from "@/lib/store-template";
import { capitalize } from "@/lib/templates";
import { FULFILLMENT_LABELS, courierOf, nextStep, type Fulfillment } from "@/lib/delivery";
import { orderOutcome, orderValue } from "@/lib/order-metrics";
import { orderRef } from "@/lib/shopper-orders";
import { formatKes } from "@/lib/utils";

import { FulfillmentPanel } from "./components/fulfillment-panel";

export const dynamic = "force-dynamic";

const when = (d: Date | null) =>
  d
    ? new Intl.DateTimeFormat("en-KE", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Nairobi" }).format(d)
    : "";

/** One order: what to pack, where it goes, the payment, and the next step. */
const OrderPage = async ({ params }: { params: { storeId: string; orderId: string } }) => {
  const { userId } = auth();
  const template = await getStoreTemplate(params.storeId);
  const order = await prismadb.order.findFirst({
    where: { id: params.orderId, storeId: params.storeId, store: { userId: userId ?? "" } },
    include: { orderItems: { include: { product: { include: { images: { take: 1 }, category: true, color: true } } } } },
  });
  if (!order) notFound();

  const outcome = orderOutcome(order, Date.now());
  const courier = courierOf(order.courier || "courier");
  const steps = ["to_pack", ...courier.steps] as Fulfillment[];
  const reachedIndex = steps.indexOf(order.fulfillment as Fulfillment);
  const stepTime: Partial<Record<Fulfillment, Date | null>> = {
    dispatched: order.dispatchedAt,
    ready: order.readyAt,
    delivered: order.completedAt,
    collected: order.completedAt,
  };
  const receipt = order.mpesaReceipt || (outcome === "paid" ? order.address : "");

  return (
    <div className="mx-auto max-w-7xl space-y-5 p-4 sm:p-6 lg:p-8">
      <div>
        <Link href={`/${params.storeId}/orders`} className="text-sm text-muted-foreground hover:underline">
          Orders
        </Link>
        <div className="mt-1 flex flex-wrap items-center gap-3">
          <h1 className="wide text-2xl font-black sm:text-3xl">Order {orderRef(order.id)}</h1>
          <OrderStatus outcome={outcome} />
          {order.fulfillment && (
            <span
              className={
                order.fulfillment === "to_pack"
                  ? "bg-brand px-2 py-0.5 text-sm font-semibold text-brand-foreground"
                  : "border border-border px-2 py-0.5 text-sm"
              }
            >
              {FULFILLMENT_LABELS[order.fulfillment as Fulfillment]}
            </span>
          )}
        </div>
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_24rem]">
        <div className="space-y-5">
          <section className="border border-border">
            <h2 className="border-b border-border px-4 py-3 font-semibold">{capitalize(template.words.items)} to pack</h2>
            <ul>
              {order.orderItems.map((item) => (
                <li key={item.id} className="grid grid-cols-[3.5rem_minmax(0,1fr)_auto] items-center gap-4 border-b border-border px-4 py-3 last:border-b-0">
                  <span className="relative h-14 w-14 overflow-hidden border border-border bg-muted">
                    {item.product.images[0] && <Image src={item.product.images[0].url} alt="" fill sizes="56px" className="object-cover" />}
                  </span>
                  <div className="min-w-0">
                    <Link href={`/${params.storeId}/products/${item.productId}`} className="block truncate font-semibold capitalize hover:underline">
                      {item.product.name}
                    </Link>
                    <p className="text-sm capitalize text-muted-foreground">
                      {item.product.category?.name}, {item.product.color?.name}
                    </p>
                  </div>
                  <span className="wide tabular text-lg font-black">
                    {item.sizeLabel || "Size not recorded"} x{item.quantity}
                  </span>
                </li>
              ))}
            </ul>
          </section>

          <section className="grid gap-5 border border-border p-4 sm:grid-cols-2">
            <div>
              <p className="text-xs text-muted-foreground">Deliver to</p>
              {order.deliveryLabel ? (
                <p className="mt-1">
                  <span className="font-semibold">{order.deliveryName}</span>
                  <br />
                  <a href={`tel:${order.deliveryPhone}`} className="hover:underline">{order.deliveryPhone}</a>
                  <br />
                  {order.deliveryLabel}
                  {order.deliveryAddress && (
                    <>
                      <br />
                      {order.deliveryAddress}
                    </>
                  )}
                </p>
              ) : (
                <p className="mt-1 text-muted-foreground">No delivery chosen: placed before delivery options, or none were offered.</p>
              )}
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Payment</p>
              <p className="mt-1">
                {formatKes(orderValue(order))} by M-Pesa
                {order.deliveryFee > 0 && <span className="text-muted-foreground"> (delivery {formatKes(order.deliveryFee)})</span>}
                {receipt && (
                  <>
                    <br />
                    Receipt <span className="font-semibold">{receipt}</span>
                  </>
                )}
                <br />
                {order.phone && (
                  <>
                    From {order.phone}
                    <br />
                  </>
                )}
                {when(order.paidAt ?? order.createdAt)}
              </p>
            </div>
          </section>
        </div>

        <section className="border-2 border-foreground p-4">
          <FulfillmentPanel
            orderId={order.id}
            paid={Boolean(order.fulfillment)}
            next={order.fulfillment ? nextStep(order.courier || "courier", order.fulfillment) : null}
            courierName={courier.name}
            asksTracking={courier.tracking}
          />
          <ol className="mt-4 space-y-1.5 border-t border-border pt-4 text-sm">
            <li>
              <span className="font-semibold">Paid</span> <span className="text-muted-foreground">{when(order.paidAt)}</span>
            </li>
            {steps.slice(1).map((s, i) => (
              <li key={s} className={i + 1 <= reachedIndex ? "" : "text-muted-foreground"}>
                <span className={i + 1 <= reachedIndex ? "font-semibold" : ""}>{FULFILLMENT_LABELS[s]}</span>{" "}
                <span className="text-muted-foreground">{when(stepTime[s] ?? null)}</span>
              </li>
            ))}
          </ol>
          {(order.trackingCode || order.trackingUrl) && (
            <p className="mt-3 text-sm">
              Tracking <span className="font-semibold">{order.trackingCode}</span>{" "}
              {order.trackingUrl && (
                <a href={order.trackingUrl} target="_blank" rel="noopener noreferrer" className="underline">
                  Open
                </a>
              )}
            </p>
          )}
        </section>
      </div>
    </div>
  );
};

export default OrderPage;
