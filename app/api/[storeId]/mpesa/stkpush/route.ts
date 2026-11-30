import { initiateStkPush, getCallbackUrl, MpesaAuthError, type MpesaConfig } from "@/lib/mpesa";
import { MpesaNotConnectedError, mpesaConfigFor, mpesaSelect } from "@/lib/mpesa-config";
import prismadb from "@/lib/prismadb";
import { sizeLabel, templateFor } from "@/lib/templates";
import { corsPreflight, jsonError, jsonOk } from "@/lib/api-response";
import { verifyShopper } from "@/lib/shopper-auth";
import { PROMPT_LIMITS, promptLimitHit, shopperIssuerFor } from "@/lib/checkout-guard";
import { effectivePrice, heldByVariant } from "@/lib/inventory";
import { checkoutDeliverySchema, parseDeliveryOptions, type DeliveryOption } from "@/lib/delivery";
import { Prisma } from "@prisma/client";

/** A checkout the shopper can fix (sold out, over the limit, price changed). */
class CheckoutError extends Error {
  constructor(message: string, public status: number) {
    super(message);
  }
}

export async function OPTIONS() {
  return corsPreflight();
}

/**
 * Start an M-Pesa STK push for the storefront cart and create a pending order.
 * Headers: Authorization: Bearer <shopper's Clerk session token>
 * Body: { phone: "2547XXXXXXXX", amount?: number, items: [{ variantId, quantity }] }
 * (older storefronts send { id: productId } instead of variantId: the product's size is used)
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

  const { phone, amount: clientAmount, userId: claimedUserId, items, delivery: deliveryInput } = body ?? {};

  if (!phone || !Array.isArray(items) || items.length === 0) {
    return jsonError("phone and items are required", 400);
  }

  // Who is paying: from the verified sign-in token, never from the body alone.
  const store = await prismadb.store.findUnique({
    where: { id: params.storeId },
    select: { status: true, shopperAuthIssuer: true, maxPerOrder: true, deliveryOptions: true, template: true, ...mpesaSelect },
  });
  if (!store) {
    return jsonError("Store not found", 404);
  }
  // Only live shops take money: pending and suspended shops are hidden from
  // shoppers, and their ID must not be usable to start a payment either.
  if (store.status !== "live") {
    return jsonError("This shop isn't taking orders right now.", 403, "shop_closed");
  }

  const template = templateFor(store.template);
  const { item, items: itemsWord } = template.words;

  // Where the money goes: this shop's own M-Pesa. Checked before any order is created.
  let mpesa: MpesaConfig;
  try {
    mpesa = mpesaConfigFor(store);
  } catch (error) {
    if (error instanceof MpesaNotConnectedError) {
      return jsonError("This shop can't take M-Pesa payments yet. Try again later.", 409, "mpesa_setup");
    }
    console.error("[MPESA_STKPUSH] config", error);
    return jsonError("Payments are unavailable right now. Try again later.", 503, "mpesa_setup");
  }

  // The buyer is always the verified token's user, never a body field.
  const issuer = await shopperIssuerFor(store);
  if (!issuer) {
    console.error("[MPESA_STKPUSH] no shopper issuer configured for", params.storeId);
    return jsonError("Payments are unavailable right now. Try again later.", 503, "auth_setup");
  }
  const shopper = await verifyShopper(req, issuer);
  if (!shopper.ok) {
    return jsonError(shopper.message, shopper.status, "auth");
  }
  if (claimedUserId && claimedUserId !== shopper.userId) {
    return jsonError("Sign in again to pay.", 403, "auth");
  }
  const userId = shopper.userId;

  if (!/^2547\d{8}$|^2541\d{8}$/.test(String(phone))) {
    return jsonError("Phone must be in the format 2547XXXXXXXX", 400);
  }

  if (await promptLimitHit(params.storeId, String(phone), userId)) {
    return jsonError(
      `Too many payment prompts for this number. Wait ${PROMPT_LIMITS.WINDOW_MINUTES} minutes and try again.`,
      429,
      "rate_limited"
    );
  }

  // Lines as sent: { variantId, quantity } (one size of a product), or the
  // older { id: productId } from storefronts that predate sizes with stock.
  // Delivery: required when the store offers options; its fee is part of the charge.
  const deliveryOptions = parseDeliveryOptions(store.deliveryOptions).filter((o) => o.enabled);
  let delivery: { option: DeliveryOption; name: string; phone: string; address: string } | null = null;
  if (deliveryOptions.length > 0) {
    const parsed = checkoutDeliverySchema.safeParse(deliveryInput);
    if (!parsed.success) {
      return jsonError(parsed.error.issues[0]?.message ?? "Choose how it gets to you", 400, "delivery");
    }
    const option = deliveryOptions.find((o) => o.id === parsed.data.optionId);
    if (!option) {
      return jsonError("That delivery option isn't available any more. Choose another.", 409, "delivery");
    }
    if (option.destination !== "none" && parsed.data.address.length < 3) {
      return jsonError(option.destination === "station" ? "Enter your pick-up station or town" : "Enter your delivery address", 400, "delivery");
    }
    delivery = { option, name: parsed.data.name, phone: parsed.data.phone, address: option.destination === "none" ? "" : parsed.data.address };
  }

  type Line = { variantId?: string; productId?: string; quantity: number };
  const lines: Line[] = [];
  for (const item of items) {
    const quantity = item?.quantity === undefined ? 1 : Number(item.quantity);
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 50) {
      return jsonError(`Choose how many ${itemsWord} you want, from 1 up.`, 400);
    }
    const variantId = typeof item?.variantId === "string" ? item.variantId : undefined;
    const productId = typeof item?.id === "string" ? item.id : undefined;
    if (!variantId && !productId) {
      return jsonError("Each item needs a size.", 400);
    }
    lines.push({ variantId, productId, quantity });
  }

  // Check sizes, stock, open holds and the store's per-order limit, and save
  // the order, in one serializable transaction: two buyers can't both take
  // the last pair. The order is saved BEFORE prompting the customer, so a
  // payment can never happen without an order on record.
  let orderId: string;
  let amount: number;
  try {
    ({ orderId, amount } = await prismadb.$transaction(
      async (tx) => {
        const variants = await tx.variant.findMany({
          where: {
            OR: [
              { id: { in: lines.flatMap((l) => (l.variantId ? [l.variantId] : [])) } },
              { productId: { in: lines.flatMap((l) => (!l.variantId && l.productId ? [l.productId] : [])) } },
            ],
            product: { storeId: params.storeId, isArchived: false },
          },
          include: { product: { select: { id: true, name: true, price: true, sizeId: true } }, size: true },
        });

        // Resolve each line to one size, then merge repeated sizes.
        const quantities = new Map<string, number>();
        for (const line of lines) {
          let variant = line.variantId ? variants.find((v) => v.id === line.variantId) : undefined;
          if (!line.variantId && line.productId) {
            const ofProduct = variants.filter((v) => v.productId === line.productId);
            variant = ofProduct.find((v) => v.sizeId === v.product.sizeId) ?? (ofProduct.length === 1 ? ofProduct[0] : undefined);
          }
          if (!variant) throw new CheckoutError(`A${/^[aeiou]/.test(item) ? "n" : ""} ${item} in your bag is no longer available. Remove it and try again.`, 409);
          quantities.set(variant.id, (quantities.get(variant.id) ?? 0) + line.quantity);
        }

        const held = await heldByVariant(Array.from(quantities.keys()), tx);
        let totalCents = 0;
        const orderLines: { productId: string; variantId: string; quantity: number; price: Prisma.Decimal; sizeLabel: string }[] = [];
        for (const [variantId, quantity] of Array.from(quantities.entries())) {
          const variant = variants.find((v) => v.id === variantId)!;
          const label = `${variant.product.name}, ${sizeLabel(variant.size, template.sizes.system) || "this size"}`;
          if (quantity > store.maxPerOrder) {
            throw new CheckoutError(
              `You can buy up to ${store.maxPerOrder} ${store.maxPerOrder === 1 ? item : itemsWord} of each ${template.sizes.system === "simple" ? "option" : "size"} per order (${label}).`,
              400
            );
          }
          const available = variant.stock - (held.get(variantId) ?? 0);
          if (available < quantity) {
            throw new CheckoutError(
              available <= 0
                ? `${label} has just sold out. Remove it from your bag and try again.`
                : `Only ${available} left of ${label}. Change the quantity and try again.`,
              409
            );
          }
          const price = effectivePrice(variant, variant.product);
          // Sum in cents to avoid floating-point drift.
          totalCents += Math.round(Number(price) * 100) * quantity;
          orderLines.push({ productId: variant.productId, variantId, quantity, price, sizeLabel: sizeLabel(variant.size, template.sizes.system) });
        }

        // M-Pesa only accepts whole KES: round up.
        const total = Math.ceil(totalCents / 100) + (delivery?.option.fee ?? 0);
        if (total < 1) throw new CheckoutError("Order total must be at least KES 1", 400);
        if (clientAmount !== undefined && Number(clientAmount) !== total) {
          throw new CheckoutError(
            `Prices have changed. Your new total is KES ${total}. Please review your cart and try again.`,
            409
          );
        }

        const order = await tx.order.create({
          data: {
            storeId: params.storeId,
            isPaid: false,
            paymentStatus: "pending",
            amount: total,
            phone,
            userId,
            ...(delivery
              ? {
                  deliveryOptionId: delivery.option.id,
                  deliveryLabel: delivery.option.label,
                  courier: delivery.option.courier,
                  deliveryFee: delivery.option.fee,
                  deliveryName: delivery.name,
                  deliveryPhone: delivery.phone,
                  deliveryAddress: delivery.address,
                }
              : {}),
            orderItems: {
              create: orderLines.map((line) => ({
                product: { connect: { id: line.productId } },
                variant: { connect: { id: line.variantId } },
                quantity: line.quantity,
                price: line.price,
                sizeLabel: line.sizeLabel,
              })),
            },
          },
        });
        return { orderId: order.id, amount: total };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable, timeout: 15000 }
    ));
  } catch (error) {
    if (error instanceof CheckoutError) return jsonError(error.message, error.status);
    // Serialization conflict: another checkout touched the same sizes at the same moment.
    if ((error as { code?: string })?.code === "P2034") {
      return jsonError(`Someone else is checking out the same ${item} right now. Try again in a moment.`, 409);
    }
    console.error("[MPESA_STKPUSH] create order", error);
    return jsonError("Could not create your order. Please try again.", 500, "db_write");
  }

  const failOrder = (message: string) =>
    prismadb.order
      .update({ where: { id: orderId }, data: { paymentStatus: "failed", paymentMessage: message } })
      .catch((error) => console.error("[MPESA_STKPUSH] mark failed", error));

  let stk: Awaited<ReturnType<typeof initiateStkPush>>;
  try {
    stk = await initiateStkPush({ config: mpesa, phone, amount, callbackUrl: getCallbackUrl(req, params.storeId) });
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
