import prismadb from "@/lib/prismadb";

/**
 * Field checks for the setup routes (colours, sizes, brands/categories,
 * billboards). Each returns an error message, or null when the input is fine.
 */
const text = (v: unknown, label: string, max: number) =>
  typeof v !== "string" || v.trim().length < 1 ? `${label} is required` : v.length > max ? `${label} can be at most ${max} characters` : null;

export const checkColor = (b: { name?: unknown; value?: unknown }) =>
  text(b.name, "Name", 40) ?? (typeof b.value === "string" && /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(b.value) ? null : "Colour must be a hex value like #FF4F00");

export const checkSize = (b: { name?: unknown; value?: unknown }) => text(b.name, "Name", 40) ?? text(b.value, "Value", 20);

export const checkBillboard = (b: { label?: unknown; imageUrl?: unknown; mobileImageUrl?: unknown }) =>
  (b.label === undefined || b.label === "" ? null : text(b.label, "Label", 80)) ??
  (typeof b.imageUrl === "string" && b.imageUrl.length <= 500 && /^https:\/\/\S+$/i.test(b.imageUrl) ? null : "Upload an image") ??
  (b.mobileImageUrl === undefined || b.mobileImageUrl === "" ||
  (typeof b.mobileImageUrl === "string" && b.mobileImageUrl.length <= 500 && /^https:\/\/\S+$/i.test(b.mobileImageUrl))
    ? null
    : "The phone image needs an https address");

/** A category's name, and a billboard from this store (never another shop's). */
export const checkCategory = async (storeId: string, b: { name?: unknown; billboardId?: unknown }) => {
  const nameError = text(b.name, "Name", 60);
  if (nameError) return nameError;
  if (typeof b.billboardId !== "string") return "Choose a billboard";
  const billboard = await prismadb.billboard.findFirst({ where: { id: b.billboardId, storeId }, select: { id: true } });
  return billboard ? null : "That billboard isn't one of this store's";
};
