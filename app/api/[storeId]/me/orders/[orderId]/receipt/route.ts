import { corsHeaders, corsPreflight, jsonError } from "@/lib/api-response";
import { receiptPdf } from "@/lib/receipt-pdf";
import { loadOrder, requireShopper, toShopperOrder } from "@/lib/shopper-orders";

export const dynamic = "force-dynamic";

export async function OPTIONS() {
  return corsPreflight();
}

/** The e-receipt PDF for a paid order of the signed-in shopper. */
export async function GET(req: Request, { params }: { params: { storeId: string; orderId: string } }) {
  try {
    const auth = await requireShopper(req, params.storeId);
    if ("error" in auth) return auth.error;
    const order = await loadOrder(params.storeId, auth.userId, params.orderId);
    if (!order) return jsonError("Order not found", 404);
    const shaped = toShopperOrder(order);
    if (shaped.payment !== "paid") return jsonError("A receipt is ready once the payment is confirmed", 409);
    const { store } = auth;
    const bytes = await receiptPdf(shaped, {
      name: store.displayName || store.name,
      location: store.contactLocation,
      contact: store.contactWhatsapp ? `WhatsApp ${store.contactWhatsapp}` : store.contactEmail,
    });
    return new Response(Buffer.from(bytes), {
      headers: {
        ...corsHeaders,
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="receipt-${shaped.ref}.pdf"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    console.error("[RECEIPT_GET]", error);
    return jsonError("Could not make the receipt", 500);
  }
}
