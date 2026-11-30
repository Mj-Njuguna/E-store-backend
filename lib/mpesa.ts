import { timingSafeEqual } from "crypto";

/**
 * One shop's Daraja settings. Each shop pays into its own paybill or till
 * (see lib/mpesa-config.ts for where these come from).
 */
export type MpesaConfig = {
  baseUrl: string;
  consumerKey: string;
  consumerSecret: string;
  passkey: string;
  /** BusinessShortCode: the paybill, or a till's store (head office) number. */
  shortCode: string;
  /** Who receives the money: the paybill again, or the till number. */
  partyB: string;
  transactionType: "CustomerPayBillOnline" | "CustomerBuyGoodsOnline";
  accountReference: string;
};

export const darajaBaseUrl = (env: string) =>
  env === "production" ? "https://api.safaricom.co.ke" : "https://sandbox.safaricom.co.ke";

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

export const getMpesaAccessToken = async (cfg: MpesaConfig): Promise<string> => {
  if (!cfg.consumerKey || !cfg.consumerSecret) {
    throw new MpesaAuthError("The M-Pesa consumer key / secret are not set");
  }

  const auth = Buffer.from(`${cfg.consumerKey}:${cfg.consumerSecret}`).toString("base64");
  const res = await fetch(
    `${cfg.baseUrl}/oauth/v1/generate?grant_type=client_credentials`,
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
const getStkCredentials = (cfg: MpesaConfig) => {
  const timestamp = new Date()
    .toISOString()
    .replace(/[-T:.Z]/g, "")
    .slice(0, 14);
  const password = Buffer.from(
    `${cfg.shortCode}${cfg.passkey}${timestamp}`
  ).toString("base64");

  return { shortCode: cfg.shortCode, timestamp, password };
};

export type StkPushResult =
  | { ok: true; checkoutRequestId: string }
  | { ok: false; message: string };

export const initiateStkPush = async ({
  config,
  phone,
  amount,
  callbackUrl,
}: {
  config: MpesaConfig;
  phone: string;
  amount: number;
  callbackUrl: string;
}): Promise<StkPushResult> => {
  const token = await getMpesaAccessToken(config);
  const { shortCode, timestamp, password } = getStkCredentials(config);

  const res = await fetch(`${config.baseUrl}/mpesa/stkpush/v1/processrequest`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      BusinessShortCode: shortCode,
      Password: password,
      Timestamp: timestamp,
      TransactionType: config.transactionType,
      Amount: amount,
      PartyA: phone,
      PartyB: config.partyB,
      PhoneNumber: phone,
      CallBackURL: callbackUrl,
      AccountReference: config.accountReference,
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
export const queryStkPush = async (config: MpesaConfig, checkoutRequestId: string): Promise<StkQueryResult> => {
  const token = await getMpesaAccessToken(config);
  const { shortCode, timestamp, password } = getStkCredentials(config);

  const res = await fetch(`${config.baseUrl}/mpesa/stkpushquery/v1/query`, {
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
