import { NextResponse } from "next/server";
import prismadb from "@/lib/prismadb";
import { isValidCallbackToken, queryStkPush } from "@/lib/mpesa";
import { mpesaConfigFor, mpesaSelect } from "@/lib/mpesa-config";
import { markOrderFailed, markOrderPaid } from "@/lib/orders";

const ok = () => NextResponse.json({ ResultCode: 0, ResultDesc: "Accepted" });

/**
 * Handle a Daraja STK push callback.
 *
 * The callback body is never trusted on its own: it is only a signal to go and
 * ask Daraja (STK push query) for the real outcome. The order amount is also
 * checked against what the callback reports.
 */
export const handleMpesaCallback = async (
  req: Request,
  storeId: string,
  token: string | undefined
) => {
  if (!isValidCallbackToken(token)) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  const callbackData = body?.Body?.stkCallback;
  const checkoutRequestId: string | undefined = callbackData?.CheckoutRequestID;

  if (!checkoutRequestId) {
    return NextResponse.json({ message: "Invalid callback payload" }, { status: 400 });
  }

  try {
    const order = await prismadb.order.findFirst({
      where: { storeId, checkoutRequestId },
    });

    // Unknown or already paid: acknowledge so Daraja stops retrying.
    // A "failed" order is still checked: Daraja may confirm a late payment.
    if (!order || order.paymentStatus === "completed") return ok();

    const store = await prismadb.store.findUnique({ where: { id: storeId }, select: mpesaSelect });
    if (!store) return ok();
    const verified = await queryStkPush(mpesaConfigFor(store), checkoutRequestId);

    if (verified.state === "failed") {
      await markOrderFailed(checkoutRequestId, verified.message);
      return ok();
    }

    if (verified.state === "pending") {
      // Daraja hasn't settled yet; the storefront's status polling will resolve it.
      return ok();
    }

    const metaItems: { Name: string; Value: string | number }[] =
      callbackData?.CallbackMetadata?.Item ?? [];
    const get = (name: string) =>
      metaItems.find((i) => i.Name === name)?.Value?.toString() ?? "";

    const reportedAmount = get("Amount");
    if (order.amount > 0 && reportedAmount && Number(reportedAmount) !== order.amount) {
      console.error("[MPESA_CALLBACK] amount mismatch", {
        checkoutRequestId,
        expected: order.amount,
        reported: reportedAmount,
      });
      await markOrderFailed(
        checkoutRequestId,
        `Amount mismatch: expected KES ${order.amount}, received KES ${reportedAmount}`
      );
      return ok();
    }

    await markOrderPaid(checkoutRequestId, {
      phone: get("PhoneNumber"),
      receipt: get("MpesaReceiptNumber"),
    });
  } catch (error) {
    // Leave the order pending; status polling falls back to querying Daraja.
    console.error("[MPESA_CALLBACK]", error);
  }

  return ok();
};
