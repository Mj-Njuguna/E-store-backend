import { handleMpesaCallback } from "@/lib/mpesa-callback";

export async function POST(
  req: Request,
  { params }: { params: { storeId: string; token: string } }
) {
  return handleMpesaCallback(req, params.storeId, params.token);
}
