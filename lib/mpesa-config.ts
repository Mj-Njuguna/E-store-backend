import type { Store } from "@prisma/client";

import { darajaBaseUrl, type MpesaConfig } from "@/lib/mpesa";
import { decryptSecret } from "@/lib/secrets";

/**
 * Where a shop's money goes. A shop with its own Daraja credentials uses them
 * (paybill or till). Only a shop explicitly marked `mpesaUsePlatform` (the
 * original store) uses the platform's environment settings. Any other shop
 * can't take payments until it connects M-Pesa: money must never land in
 * someone else's account.
 */
export class MpesaNotConnectedError extends Error {
  constructor() {
    super("This shop hasn't connected M-Pesa yet");
    this.name = "MpesaNotConnectedError";
  }
}

type MpesaFields = Pick<
  Store,
  | "displayName"
  | "name"
  | "mpesaType"
  | "mpesaEnv"
  | "mpesaShortcode"
  | "mpesaTill"
  | "mpesaConsumerKeyEnc"
  | "mpesaConsumerSecretEnc"
  | "mpesaPasskeyEnc"
  | "mpesaUsePlatform"
>;

export const mpesaSelect = {
  displayName: true,
  name: true,
  mpesaType: true,
  mpesaEnv: true,
  mpesaShortcode: true,
  mpesaTill: true,
  mpesaConsumerKeyEnc: true,
  mpesaConsumerSecretEnc: true,
  mpesaPasskeyEnc: true,
  mpesaUsePlatform: true,
} as const;

/** Whether the shop has all its own credentials saved. */
export const hasOwnMpesa = (s: MpesaFields) =>
  Boolean(s.mpesaShortcode && s.mpesaConsumerKeyEnc && s.mpesaConsumerSecretEnc && s.mpesaPasskeyEnc && (s.mpesaType !== "till" || s.mpesaTill));

/** M-Pesa account reference: the shop name, as Daraja allows (letters/digits, 12 max). */
const reference = (s: MpesaFields) => ((s.displayName || s.name).replace(/[^A-Za-z0-9]/g, "").slice(0, 12) || "Shop");

export const mpesaConfigFor = (s: MpesaFields): MpesaConfig => {
  if (hasOwnMpesa(s)) {
    const till = s.mpesaType === "till";
    return {
      baseUrl: darajaBaseUrl(s.mpesaEnv),
      consumerKey: decryptSecret(s.mpesaConsumerKeyEnc),
      consumerSecret: decryptSecret(s.mpesaConsumerSecretEnc),
      passkey: decryptSecret(s.mpesaPasskeyEnc),
      shortCode: s.mpesaShortcode,
      partyB: till ? s.mpesaTill : s.mpesaShortcode,
      transactionType: till ? "CustomerBuyGoodsOnline" : "CustomerPayBillOnline",
      accountReference: reference(s),
    };
  }
  if (s.mpesaUsePlatform) {
    const shortCode = process.env.MPESA_BUSINESS_SHORT_CODE ?? "";
    return {
      baseUrl: darajaBaseUrl(process.env.MPESA_ENV ?? "sandbox"),
      consumerKey: process.env.MPESA_CONSUMER_KEY ?? "",
      consumerSecret: process.env.MPESA_CONSUMER_SECRET ?? "",
      passkey: process.env.MPESA_PASSKEY ?? "",
      shortCode,
      partyB: shortCode,
      transactionType: "CustomerPayBillOnline",
      accountReference: reference(s),
    };
  }
  throw new MpesaNotConnectedError();
};
