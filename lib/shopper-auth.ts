import { createRemoteJWKSet, jwtVerify } from "jose";

/**
 * Who is checking out: verified from the shopper's Clerk session token, not
 * from anything the browser claims.
 *
 * Shoppers sign in to the storefront, which may use a different Clerk
 * instance from this admin (and, with many vendors, one per store). Each
 * store records the issuer it trusts (`Store.shopperAuthIssuer`, e.g.
 * https://alive-sloth-93.clerk.accounts.dev). Tokens are checked against
 * that issuer's public keys, so a token minted by any other Clerk instance
 * is refused.
 */

const keySets = new Map<string, ReturnType<typeof createRemoteJWKSet>>();

const keysFor = (issuer: string) => {
  let keys = keySets.get(issuer);
  if (!keys) {
    keys = createRemoteJWKSet(new URL(`${issuer}/.well-known/jwks.json`));
    keySets.set(issuer, keys);
  }
  return keys;
};

export type ShopperCheck =
  | { ok: true; userId: string }
  | { ok: false; status: 401; message: string };

/**
 * The signed-in shopper's user id from `Authorization: Bearer <token>`.
 * `issuer` is the store's trusted Clerk issuer (no trailing slash).
 */
export const verifyShopper = async (req: Request, issuer: string): Promise<ShopperCheck> => {
  const header = req.headers.get("authorization") ?? "";
  const token = /^Bearer\s+(.+)$/i.exec(header)?.[1];
  if (!token) {
    return { ok: false, status: 401, message: "Sign in again to pay." };
  }

  try {
    const { payload } = await jwtVerify(token, keysFor(issuer), {
      issuer,
      algorithms: ["RS256"],
      clockTolerance: 5,
    });
    if (typeof payload.sub !== "string" || !payload.sub) {
      return { ok: false, status: 401, message: "Sign in again to pay." };
    }
    return { ok: true, userId: payload.sub };
  } catch (error) {
    const expired = (error as { code?: string })?.code === "ERR_JWT_EXPIRED";
    return {
      ok: false,
      status: 401,
      message: expired ? "Your sign-in has expired. Sign in again to pay." : "We couldn't confirm your sign-in. Sign in again to pay.",
    };
  }
};
