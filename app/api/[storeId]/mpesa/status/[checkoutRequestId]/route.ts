import prismadb from "@/lib/prismadb";
import { queryStkPush } from "@/lib/mpesa";
import { mpesaConfigFor, mpesaSelect } from "@/lib/mpesa-config";
import { markOrderFailed, markOrderPaid } from "@/lib/orders";
import { corsPreflight, jsonError, jsonOk } from "@/lib/api-response";

export const dynamic = "force-dynamic";

// Only ask Daraja directly once the callback has had a fair chance to arrive.
const QUERY_FALLBACK_AFTER_MS = 20_000;
const QUERY_MIN_INTERVAL_MS = 15_000;

export async function OPTIONS() {
  return corsPreflight();
}

/**
 * Payment status for the storefront to poll.
 * Returns: { status: "pending" | "completed" | "failed", message?: string }
 */
export async function GET(
  _req: Request,
  { params }: { params: { storeId: string; checkoutRequestId: string } }
) {
  try {
    const order = await prismadb.order.findFirst({
      where: { storeId: params.storeId, checkoutRequestId: params.checkoutRequestId },
    });

    if (!order) {
      return jsonError("Payment request not found", 404);
    }

    if (order.paymentStatus !== "pending") {
      return jsonOk({
        status: order.paymentStatus,
        message: order.paymentMessage,
        // M-Pesa receipt number (stored in `address`), only set once the callback confirmed payment.
        receipt: order.paymentStatus === "completed" ? order.address : "",
      });
    }

    // Callback hasn't arrived yet: fall back to asking Daraja directly, at most
    // once per QUERY_MIN_INTERVAL_MS per order (Safaricom's firewall blocks bursts).
    // updatedAt doubles as "last queried at": each query touches the order.
    const now = Date.now();
    if (
      now - order.createdAt.getTime() > QUERY_FALLBACK_AFTER_MS &&
      now - order.updatedAt.getTime() > QUERY_MIN_INTERVAL_MS
    ) {
      await prismadb.order.update({ where: { id: order.id }, data: { updatedAt: new Date() } });
      try {
        const store = await prismadb.store.findUnique({ where: { id: params.storeId }, select: mpesaSelect });
        if (!store) return jsonOk({ status: "pending", message: "" });
        const result = await queryStkPush(mpesaConfigFor(store), params.checkoutRequestId);

        if (result.state === "completed") {
          // Daraja's query has no receipt number; it arrives later with the callback.
          await markOrderPaid(params.checkoutRequestId);
          return jsonOk({ status: "completed", message: "", receipt: "" });
        }

        if (result.state === "failed") {
          await markOrderFailed(params.checkoutRequestId, result.message);
          return jsonOk({ status: "failed", message: result.message });
        }
      } catch (error) {
        // Daraja unavailable or rate-limited: report pending and let the client retry.
        console.error("[MPESA_STATUS_QUERY]", error);
      }
    }

    return jsonOk({ status: "pending", message: "" });
  } catch (error) {
    console.error("[MPESA_STATUS]", error);
    return jsonError("Could not check payment status", 500);
  }
}
