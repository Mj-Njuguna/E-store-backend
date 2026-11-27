import { handleMpesaCallback } from "@/lib/mpesa-callback";

/**
 * Callback without a token. Only accepted while MPESA_CALLBACK_SECRET is unset;
 * once it is set, Daraja is given /callback/[token] instead.
 */
export async function POST(
  req: Request,
  { params }: { params: { storeId: string } }
) {
  return handleMpesaCallback(req, params.storeId, undefined);
}
