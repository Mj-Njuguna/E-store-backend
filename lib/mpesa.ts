import { timingSafeEqual } from "crypto";

const DARAJA_BASE_URL =
  process.env.MPESA_ENV === "production"
    ? "https://api.safaricom.co.ke"
    : "https://sandbox.safaricom.co.ke";

/**
 * Daraja does not sign callbacks, so the callback URL carries a secret path
 * segment (MPESA_CALLBACK_SECRET). Requests without it are rejected.
 */
export const getCallbackUrl = (req: Request, storeId: string) => {
  const backendUrl = process.env.NEXT_PUBLIC_BACKEND_URL || new URL(req.url).origin;
  const secret = process.env.MPESA_CALLBACK_SECRET;
  const base = `${backendUrl}/api/${storeId}/mpesa/callback`;
  return secret ? `${base}/${encodeURIComponent(secret)}` : base;
};

/** Constant-time check of the callback token. True when no secret is configured. */
export const isValidCallbackToken = (token: string | undefined) => {
  const secret = process.env.MPESA_CALLBACK_SECRET;
  if (!secret) return true;
  if (!token) return false;
  const a = Buffer.from(token);
  const b = Buffer.from(secret);
  return a.length === b.length && timingSafeEqual(a, b);
};

/** Daraja rejected the consumer key/secret (or they are missing). */
export class MpesaAuthError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "MpesaAuthError";
  }
}

export const getMpesaAccessToken = async (): Promise<string> => {
  const { MPESA_CONSUMER_KEY, MPESA_CONSUMER_SECRET } = process.env;
  if (!MPESA_CONSUMER_KEY || !MPESA_CONSUMER_SECRET) {
    throw new MpesaAuthError("MPESA_CONSUMER_KEY / MPESA_CONSUMER_SECRET are not set");
  }

  const auth = Buffer.from(`${MPESA_CONSUMER_KEY}:${MPESA_CONSUMER_SECRET}`).toString("base64");
  const res = await fetch(
    `${DARAJA_BASE_URL}/oauth/v1/generate?grant_type=client_credentials`,
    { headers: { Authorization: `Basic ${auth}` }, cache: "no-store" }
  );

  if (!res.ok) {
    throw new MpesaAuthError(`M-Pesa auth failed (${res.status})`);
  }

  const data = await res.json().catch(() => ({}));
  if (!data.access_token) {
    throw new MpesaAuthError("M-Pesa auth returned no access token");
  }
  return data.access_token;
};

/** Daraja timestamp (YYYYMMDDHHmmss) and the password derived from it. */
const getStkCredentials = () => {
  const { MPESA_BUSINESS_SHORT_CODE, MPESA_PASSKEY } = process.env;
  const timestamp = new Date()
    .toISOString()
    .replace(/[-T:.Z]/g, "")
    .slice(0, 14);
  const password = Buffer.from(
    `${MPESA_BUSINESS_SHORT_CODE}${MPESA_PASSKEY}${timestamp}`
  ).toString("base64");

  return { shortCode: MPESA_BUSINESS_SHORT_CODE, timestamp, password };
};

export type StkPushResult =
  | { ok: true; checkoutRequestId: string }
  | { ok: false; message: string };

export const initiateStkPush = async ({
  phone,
  amount,
  callbackUrl,
}: {
  phone: string;
  amount: number;
  callbackUrl: string;
}): Promise<StkPushResult> => {
  const token = await getMpesaAccessToken();
  const { shortCode, timestamp, password } = getStkCredentials();

  const res = await fetch(`${DARAJA_BASE_URL}/mpesa/stkpush/v1/processrequest`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      BusinessShortCode: shortCode,
      Password: password,
      Timestamp: timestamp,
      TransactionType: "CustomerPayBillOnline",
      Amount: amount,
      PartyA: phone,
      PartyB: shortCode,
      PhoneNumber: phone,
      CallBackURL: callbackUrl,
      AccountReference: "E-Shop",
      TransactionDesc: "Order payment",
    }),
    cache: "no-store",
  });

  const data = await res.json().catch(() => ({}));

  if (!data.CheckoutRequestID) {
    return {
      ok: false,
      message: data.errorMessage || data.ResponseDescription || "STK push failed",
    };
  }

  return { ok: true, checkoutRequestId: data.CheckoutRequestID };
};

export type StkQueryResult =
  | { state: "pending" }
  | { state: "completed" }
  | { state: "failed"; message: string };

/**
 * Ask Daraja directly for the outcome of an STK push. Used as a fallback
 * when the callback has not arrived (e.g. callback URL unreachable).
 */
export const queryStkPush = async (checkoutRequestId: string): Promise<StkQueryResult> => {
  const token = await getMpesaAccessToken();
  const { shortCode, timestamp, password } = getStkCredentials();

  const res = await fetch(`${DARAJA_BASE_URL}/mpesa/stkpushquery/v1/query`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      BusinessShortCode: shortCode,
      Password: password,
      Timestamp: timestamp,
      CheckoutRequestID: checkoutRequestId,
    }),
    cache: "no-store",
  });

  const data = await res.json().catch(() => ({}));

  // While the customer has not responded yet, Daraja answers either with an
  // errorCode and no ResultCode (e.g. "500.001.1001: The transaction is being
  // processed") or with ResultCode 4999 ("The transaction is still under
  // processing"). A non-JSON reply (e.g. Safaricom's firewall) is also not final.
  if (data.ResultCode === undefined || data.ResultCode === null) {
    return { state: "pending" };
  }

  if (
    String(data.ResultCode) === "4999" ||
    /being processed|under processing/i.test(String(data.ResultDesc ?? ""))
  ) {
    return { state: "pending" };
  }

  if (String(data.ResultCode) === "0") {
    return { state: "completed" };
  }

  return { state: "failed", message: data.ResultDesc || "Payment was not completed." };
};
