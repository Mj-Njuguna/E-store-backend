import { NextResponse } from "next/server";
import { markOrderFailed, markOrderPaid } from "@/lib/orders";

/** Daraja posts the STK push outcome here. Always answer 200 once parsed so Daraja stops retrying. */
export async function POST(req: Request) {
  const body = await req.json().catch(() => null);

  const callbackData = body?.Body?.stkCallback;

  if (!callbackData) {
    return NextResponse.json({ message: "Invalid callback payload" }, { status: 400 });
  }

  const { CheckoutRequestID, ResultCode, ResultDesc, CallbackMetadata } = callbackData;

  try {
    // ResultCode 0 = success; anything else (1032 cancelled, 1 insufficient funds, ...) = failed
    if (Number(ResultCode) !== 0) {
      await markOrderFailed(CheckoutRequestID, ResultDesc || "Payment was not completed.");
      return NextResponse.json({ ok: true });
    }

    const metaItems: { Name: string; Value: string | number }[] =
      CallbackMetadata?.Item ?? [];

    const get = (name: string) =>
      metaItems.find((i) => i.Name === name)?.Value?.toString() ?? "";

    await markOrderPaid(CheckoutRequestID, {
      phone: get("PhoneNumber"),
      receipt: get("MpesaReceiptNumber"),
    });
  } catch (error) {
    console.log("[MPESA_CALLBACK]", error);
  }

  return NextResponse.json({ ok: true });
}
