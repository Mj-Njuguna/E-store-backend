import { initiateStkPush } from "@/lib/mpesa";
import prismadb from "@/lib/prismadb";
import { corsPreflight, jsonError, jsonOk } from "@/lib/api-response";

export async function OPTIONS() {
  return corsPreflight();
}

/**
 * Start an M-Pesa STK push for the storefront cart and create a pending order.
 * Body: { phone: "2547XXXXXXXX", amount: number, userId: string, items: [{ id, quantity }] }
 * Returns: { checkoutRequestId, orderId }
 */
export async function POST(
  req: Request,
  { params }: { params: { storeId: string } }
) {
  let body: any;
  try {
    body = await req.json();
  } catch {
    return jsonError("Invalid JSON body", 400);
  }

  const { phone, amount, userId, items } = body ?? {};

  if (!phone || !amount || !userId || !items?.length) {
    return jsonError("phone, amount, userId and items are required", 400);
  }

  const backendUrl = process.env.NEXT_PUBLIC_BACKEND_URL || new URL(req.url).origin;
  const callbackUrl = `${backendUrl}/api/${params.storeId}/mpesa/callback`;

  try {
    const stk = await initiateStkPush({ phone, amount, callbackUrl });

    if (!stk.ok) {
      return jsonError(stk.message, 502);
    }

    const productIds: string[] = items.map((item: { id: string }) => item.id);

    const order = await prismadb.order.create({
      data: {
        storeId: params.storeId,
        isPaid: false,
        paymentStatus: "pending",
        phone,
        userId,
        checkoutRequestId: stk.checkoutRequestId,
        orderItems: {
          create: productIds.map((productId) => ({
            product: { connect: { id: productId } },
          })),
        },
      },
    });

    return jsonOk({ checkoutRequestId: stk.checkoutRequestId, orderId: order.id });
  } catch (error) {
    console.log("[MPESA_STKPUSH]", error);
    return jsonError("Could not start M-Pesa payment. Please try again.", 500);
  }
}
