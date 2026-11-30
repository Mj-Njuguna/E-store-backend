import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs";
import * as z from "zod";

import prismadb from "@/lib/prismadb";
import { darajaBaseUrl, getMpesaAccessToken, MpesaAuthError } from "@/lib/mpesa";
import { decryptSecret, encryptSecret, secretsAvailable } from "@/lib/secrets";

const digits = (label: string) => z.string().trim().regex(/^\d{5,8}$/, `${label}: use the 5 to 8 digit number`);

/**
 * The shop's own M-Pesa. Secret fields left blank keep what is saved, so the
 * owner can change the till without re-entering keys. Secrets never come back
 * from this route.
 */
const schema = z
  .object({
    type: z.enum(["paybill", "till"]),
    env: z.enum(["sandbox", "production"]),
    shortcode: digits("Business short code"),
    till: z.string().trim().default(""),
    consumerKey: z.string().trim().max(200).default(""),
    consumerSecret: z.string().trim().max(200).default(""),
    passkey: z.string().trim().max(200).default(""),
  })
  .refine((v) => v.type !== "till" || /^\d{5,8}$/.test(v.till), { message: "Till number: use the 5 to 8 digit number", path: ["till"] });

const fail = (message: string, status: number, field?: string) => NextResponse.json({ message, field }, { status });

/** Save and check the shop's Daraja credentials (owner only). */
export async function PATCH(req: Request, { params }: { params: { storeId: string } }) {
  try {
    const { userId } = auth();
    if (!userId) return fail("Sign in again", 403);
    if (!secretsAvailable()) return fail("M-Pesa can't be connected on this server yet. Contact the platform.", 503);

    const parsed = schema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      return fail(issue?.message ?? "Check the details", 400, issue?.path[0]?.toString());
    }
    const v = parsed.data;

    const store = await prismadb.store.findFirst({
      where: { id: params.storeId, userId },
      select: { mpesaConsumerKeyEnc: true, mpesaConsumerSecretEnc: true, mpesaPasskeyEnc: true },
    });
    if (!store) return fail("Store not found", 404);

    // Blank = keep the saved value. A saved value the key can't read counts as missing.
    const keep = (enc: string) => {
      try {
        return enc ? decryptSecret(enc) : "";
      } catch {
        return "";
      }
    };
    const consumerKey = v.consumerKey || keep(store.mpesaConsumerKeyEnc);
    const consumerSecret = v.consumerSecret || keep(store.mpesaConsumerSecretEnc);
    const passkey = v.passkey || keep(store.mpesaPasskeyEnc);
    if (!consumerKey) return fail("Enter the consumer key", 400, "consumerKey");
    if (!consumerSecret) return fail("Enter the consumer secret", 400, "consumerSecret");
    if (!passkey) return fail("Enter the passkey", 400, "passkey");

    // Check the key and secret with Daraja (a login only: no prompt, no money moves).
    try {
      await getMpesaAccessToken({
        baseUrl: darajaBaseUrl(v.env),
        consumerKey,
        consumerSecret,
        passkey,
        shortCode: v.shortcode,
        partyB: v.shortcode,
        transactionType: "CustomerPayBillOnline",
        accountReference: "Check",
      });
    } catch (error) {
      if (error instanceof MpesaAuthError) {
        return fail(
          `Safaricom didn't accept this consumer key and secret for ${v.env === "production" ? "live" : "sandbox"}. Check them and the environment.`,
          400,
          "consumerKey"
        );
      }
      console.error("[MPESA_SETTINGS] daraja", error);
      return fail("Couldn't reach Safaricom to check the keys. Try again in a minute.", 502);
    }

    await prismadb.store.updateMany({
      where: { id: params.storeId, userId },
      data: {
        mpesaType: v.type,
        mpesaEnv: v.env,
        mpesaShortcode: v.shortcode,
        mpesaTill: v.type === "till" ? v.till : "",
        mpesaConsumerKeyEnc: encryptSecret(consumerKey),
        mpesaConsumerSecretEnc: encryptSecret(consumerSecret),
        mpesaPasskeyEnc: encryptSecret(passkey),
        mpesaVerifiedAt: new Date(),
      },
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[MPESA_SETTINGS_PATCH]", error);
    return fail("Could not save", 500);
  }
}

/** Disconnect: forget the shop's credentials. Checkout stops until it reconnects. */
export async function DELETE(_req: Request, { params }: { params: { storeId: string } }) {
  try {
    const { userId } = auth();
    if (!userId) return fail("Sign in again", 403);
    const result = await prismadb.store.updateMany({
      where: { id: params.storeId, userId },
      data: {
        mpesaShortcode: "",
        mpesaTill: "",
        mpesaConsumerKeyEnc: "",
        mpesaConsumerSecretEnc: "",
        mpesaPasskeyEnc: "",
        mpesaVerifiedAt: null,
      },
    });
    if (result.count === 0) return fail("Store not found", 404);
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[MPESA_SETTINGS_DELETE]", error);
    return fail("Could not disconnect", 500);
  }
}
