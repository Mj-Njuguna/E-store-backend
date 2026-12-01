"use client";

/**
 * Ask the server to remove a just-replaced or trashed upload from Cloudinary.
 * The server only removes it if nothing saved uses it, so this is safe to call
 * for any upload; fire and forget.
 */
export const discardUpload = (storeId: string | string[] | undefined, url: string | null | undefined) => {
  if (!url || typeof storeId !== "string") return;
  fetch(`/api/${storeId}/uploads/discard`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ url }),
    keepalive: true,
  }).catch(() => {});
};
