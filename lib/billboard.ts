/**
 * Billboard videos must come from the store's Cloudinary (the upload widget),
 * so a banner can't point the shop at another site. Empty = no video.
 */
export const isBillboardVideoUrl = (value: unknown): value is string =>
  typeof value === "string" && (value === "" || /^https:\/\/res\.cloudinary\.com\/[^/]+\/video\/upload\/\S+$/.test(value));
