import { initiateStkPush, getCallbackUrl, MpesaAuthError } from "@/lib/mpesa";
import prismadb from "@/lib/prismadb";
import { corsPreflight, jsonError, jsonOk } from "@/lib/api-response";
import { verifyShopper } from "@/lib/shopper-auth";

// Every listing is one physical pair, so an order can hold at most one of each.
const MAX_QUANTITY_PER_ITEM = 1;

export async function OPTIONS() {
  return corsPreflight();
}

/**
 * Start an M-Pesa STK push for the storefront cart and create a pending order.
 * Headers: Authorization: Bearer <shopper's Clerk session token>
 * Body: { phone: "2547XXXXXXXX", amount?: number, items: [{ id, quantity }] }
 * The order belongs to the user in the verified token. Stores without a trusted
 * shopper issuer yet fall back to the body's `userId` (older storefronts).
 * The charged amount is always computed here from database prices. If the client
 * sends `amount` and it differs (prices changed / tampered), the request is rejected.
 * Returns: { checkoutRequestId, orderId, amount }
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

  const { phone, amount: clientAmount, userId: claimedUserId, items } = body ?? {};

  if (!phone || !Array.isArray(items) || items.length === 0) {
    return jsonError("phone and items are required", 400);
  }

  // Who is paying: from the verified sign-in token, never from the body alone.
  const store = await prismadb.store.findUnique({
    where: { id: params.storeId },
    select: { shopperAuthIssuer: true },
  });
  if (!store) {
    return jsonError("Store not found", 404);
  }

  let userId: string;
  if (store.shopperAuthIssuer) {
    const shopper = await verifyShopper(req, store.shopperAuthIssuer);
    if (!shopper.ok) {
      return jsonError(shopper.message, shopper.status, "auth");
    }
    if (claimedUserId && claimedUserId !== shopper.userId) {
      return jsonError("Sign in again to pay.", 403, "auth");
    }
    userId = shopper.userId;
  } else {
    if (typeof claimedUserId !== "string" || !claimedUserId) {
      return jsonError("Sign in to pay.", 401, "auth");
    }
    userId = claimedUserId;
  }

  if (!/^2547\d{8}$|^2541\d{8}$/.test(String(phone))) {
    return jsonError("Phone must be in the format 2547XXXXXXXX", 400);
  }

  // Merge duplicate lines and validate quantities.
  const quantities = new Map<string, number>();
  for (const item of items) {
    const id = typeof item?.id === "string" ? item.id : "";
    const quantity = item?.quantity === undefined ? 1 : Number(item.quantity);
    if (!id || !Number.isInteger(quantity) || quantity < 1 || quantity > MAX_QUANTITY_PER_ITEM) {
      return jsonError("Each pair is one of a kind: you can buy one of each listing", 400);
    }
    const total = (quantities.get(id) ?? 0) + quantity;
    if (total > MAX_QUANTITY_PER_ITEM) {
      return jsonError("Each pair is one of a kind: you can buy one of each listing", 400);
    }
    quantities.set(id, total);
  }

  // Each step reports which stage failed so live errors can be diagnosed.
  let products: { id: string; name: string; price: unknown }[];
  try {
    products = await prismadb.product.findMany({
      where: {
        id: { in: Array.from(quantities.keys()) },
        storeId: params.storeId,
        isArchived: false,
      },
      select: { id: true, name: true, price: true },
    });
  } catch (error) {
    console.error("[MPESA_STKPUSH] load products", error);
    return jsonError("Could not load your cart items. Please try again.", 500, "db_read");
  }

  if (products.length !== quantities.size) {
    return jsonError(
      "Some items in your cart are no longer available. Please remove them and try again.",
      409
    );
  }

  // Sum in cents to avoid floating-point drift, then round up: M-Pesa only accepts whole KES.
  const totalCents = products.reduce(
    (sum, product) =>
      sum + Math.round(Number(product.price) * 100) * (quantities.get(product.id) ?? 0),
    0
  );
  const amount = Math.ceil(totalCents / 100);

  if (amount < 1) {
    return jsonError("Order total must be at least KES 1", 400);
  }

  if (clientAmount !== undefined && Number(clientAmount) !== amount) {
    return jsonError(
      `Prices have changed. Your new total is KES ${amount}. Please review your cart and try again.`,
      409
    );
  }

  // Save the order BEFORE prompting the customer, so a payment can never
  // happen without an order on record.
  let orderId: string;
  try {
    const order = await prismadb.order.create({
      data: {
        storeId: params.storeId,
        isPaid: false,
        paymentStatus: "pending",
        amount,
        phone,
        userId,
        orderItems: {
          create: products.map((product) => ({
            product: { connect: { id: product.id } },
            quantity: quantities.get(product.id) ?? 1,
          })),
        },
      },
    });
    orderId = order.id;
  } catch (error) {
    console.error("[MPESA_STKPUSH] create order", error);
    return jsonError("Could not create your order. Please try again.", 500, "db_write");
  }

  const failOrder = (message: string) =>
    prismadb.order
      .update({ where: { id: orderId }, data: { paymentStatus: "failed", paymentMessage: message } })
      .catch((error) => console.error("[MPESA_STKPUSH] mark failed", error));

  let stk: Awaited<ReturnType<typeof initiateStkPush>>;
  try {
    stk = await initiateStkPush({ phone, amount, callbackUrl: getCallbackUrl(req, params.storeId) });
  } catch (error) {
    console.error("[MPESA_STKPUSH] daraja", error);
    const isAuth = error instanceof MpesaAuthError;
    const message = isAuth
      ? "M-Pesa is not configured correctly for this store. Please contact the store."
      : "Could not reach M-Pesa. Please try again.";
    await failOrder(message);
    return jsonError(message, 502, isAuth ? "mpesa_auth" : "mpesa_request");
  }

  if (!stk.ok) {
    await failOrder(stk.message);
    return jsonError(stk.message, 502, "mpesa_rejected");
  }

  try {
    await prismadb.order.update({
      where: { id: orderId },
      data: { checkoutRequestId: stk.checkoutRequestId },
    });
  } catch (error) {
    // The prompt is already on the customer's phone; log enough to reconcile by hand.
    console.error("[MPESA_STKPUSH] link order", { orderId, checkoutRequestId: stk.checkoutRequestId }, error);
    return jsonError("Payment started but could not be tracked. Please contact the store.", 500, "db_link");
  }

  return jsonOk({ checkoutRequestId: stk.checkoutRequestId, orderId, amount });
}
