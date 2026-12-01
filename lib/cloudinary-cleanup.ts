import { createHash } from "crypto";

import prismadb from "@/lib/prismadb";

/**
 * Removes uploaded files from Cloudinary once nothing uses them, so replaced
 * and deleted billboards (and discarded uploads) don't pile up in the account.
 *
 * Needs CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET (server only). Without
 * them it does nothing. A file is only removed when it is in this account
 * and no billboard, product photo or shop logo still points at it. Never
 * throws: a failed removal only leaves a file behind.
 */

const CLOUD = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME ?? "";

type Asset = { resourceType: "image" | "video"; publicId: string };

/**
 * https://res.cloudinary.com/<cloud>/<image|video>/upload/[transforms/][v123/]<public_id>.<ext>
 * -> { resourceType, publicId }. Null for other accounts and hosts.
 */
export const assetOf = (url: string): Asset | null => {
  const m = /^https:\/\/res\.cloudinary\.com\/([^/]+)\/(image|video)\/upload\/(.+)$/.exec(url ?? "");
  if (!m || !CLOUD || m[1] !== CLOUD) return null;
  const parts = m[3].split("/");
  // Drop transformation segments (contain "_" settings like w_400 or e_blur:800) and the version.
  const v = parts.findIndex((p) => /^v\d+$/.test(p));
  const rest = v >= 0 ? parts.slice(v + 1) : parts.filter((p) => !/^[a-z]{1,3}_/.test(p));
  const publicId = rest.join("/").replace(/\.[a-z0-9]+$/i, "");
  return publicId ? { resourceType: m[2] as Asset["resourceType"], publicId } : null;
};

/** Whether any record still points at this file (any address form of it). */
const inUse = async (publicId: string) => {
  const like = { contains: publicId };
  const [billboards, images, stores] = await Promise.all([
    prismadb.billboard.count({ where: { OR: [{ imageUrl: like }, { videoUrl: like }, { mobileImageUrl: like }] } }),
    prismadb.image.count({ where: { url: like } }),
    prismadb.store.count({ where: { OR: [{ logoUrl: like }, { faviconUrl: like }, { logoDarkUrl: like }] } }),
  ]);
  return billboards + images + stores > 0;
};

const destroy = async ({ resourceType, publicId }: Asset) => {
  const key = process.env.CLOUDINARY_API_KEY ?? "";
  const secret = process.env.CLOUDINARY_API_SECRET ?? "";
  const timestamp = Math.floor(Date.now() / 1000);
  // Signed request: sha1 of the sorted params plus the secret (Cloudinary upload API).
  const signature = createHash("sha1").update(`invalidate=true&public_id=${publicId}&timestamp=${timestamp}${secret}`).digest("hex");
  const body = new URLSearchParams({ public_id: publicId, timestamp: String(timestamp), api_key: key, signature, invalidate: "true" });
  const res = await fetch(`https://api.cloudinary.com/v1_1/${CLOUD}/${resourceType}/destroy`, {
    method: "POST",
    body,
    cache: "no-store",
    signal: AbortSignal.timeout(5000),
  });
  const data = await res.json().catch(() => ({}));
  return res.ok && (data.result === "ok" || data.result === "not found");
};

export const cleanupAvailable = () =>
  Boolean(CLOUD && process.env.CLOUDINARY_API_KEY && process.env.CLOUDINARY_API_SECRET);

/**
 * Remove these files from Cloudinary if nothing uses them any more. Call
 * after the database change (so the old record no longer counts as a user).
 * Returns how many were removed.
 */
export const removeUnusedUploads = async (urls: (string | null | undefined)[]) => {
  if (!cleanupAvailable()) return 0;
  let removed = 0;
  for (const url of Array.from(new Set(urls.filter(Boolean) as string[]))) {
    const asset = assetOf(url);
    if (!asset) continue;
    try {
      if (await inUse(asset.publicId)) continue;
      if (await destroy(asset)) removed += 1;
      else console.warn("[CLOUDINARY_CLEANUP] not removed", asset.publicId);
    } catch (error) {
      console.warn("[CLOUDINARY_CLEANUP]", asset.publicId, error);
    }
  }
  return removed;
};
