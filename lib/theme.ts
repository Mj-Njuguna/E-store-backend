import * as z from "zod";

import type { ShopTemplate } from "@/lib/templates";

/**
 * The shop's look: the template's colours and font, adjusted by the owner on
 * the Theme page. Choices are guarded so a shop stays readable:
 * - accent: any colour; the text on it is black or white, whichever contrasts more;
 * - background: one of a few light tones (product photos have light grey backgrounds);
 * - text: one of a few near-blacks, all readable on every background;
 * - font: one of the display fonts the storefront ships;
 * - corners: square or slightly rounded.
 * Stored on Store.themeOverrides as JSON; empty = the template's look.
 */

export const BACKGROUNDS = {
  concrete: { label: "Concrete", canvas: "#E6E6E3", paper: "#FFFFFF", muted: "#5C5C5A", rule: "#C9C9C5" },
  linen: { label: "Linen", canvas: "#F1ECE3", paper: "#FFFCF7", muted: "#69645B", rule: "#D6CFC2" },
  porcelain: { label: "Porcelain", canvas: "#F4F4F2", paper: "#FFFFFF", muted: "#5E5E5A", rule: "#D4D4D0" },
  mist: { label: "Mist", canvas: "#E4E9EE", paper: "#FFFFFF", muted: "#525C66", rule: "#C3CCD5" },
  sand: { label: "Sand", canvas: "#EBE2D2", paper: "#FFFBF3", muted: "#665C4D", rule: "#D2C4AB" },
} as const;
export type BackgroundId = keyof typeof BACKGROUNDS;

export const INKS = {
  black: { label: "Black", hex: "#000000" },
  warm: { label: "Warm black", hex: "#1B1A17" },
  cool: { label: "Cool black", hex: "#141A20" },
} as const;
export type InkId = keyof typeof INKS;

/** Display fonts the storefront ships (it loads only the one in use). */
export const FONTS = {
  archivo: { label: "Archivo", note: "Wide and sporty", family: "Archivo", google: "Archivo:wdth,wght@112..125,800..900" },
  bricolage: { label: "Bricolage Grotesque", note: "Friendly, with character", family: "Bricolage Grotesque", google: "Bricolage+Grotesque:wght@700..800" },
  fraunces: { label: "Fraunces", note: "Soft serif, boutique", family: "Fraunces", google: "Fraunces:wght@700..900" },
  syne: { label: "Syne", note: "Extended, gallery-like", family: "Syne", google: "Syne:wght@700..800" },
  unbounded: { label: "Unbounded", note: "Round and bold", family: "Unbounded", google: "Unbounded:wght@700..900" },
} as const;
export type FontId = keyof typeof FONTS;

export const CORNERS = ["square", "rounded"] as const;
export type Corners = (typeof CORNERS)[number];

/** A few starting points for the accent; any colour is allowed. */
export const ACCENT_SUGGESTIONS = ["#FF4F00", "#2B3FF5", "#0F7B4A", "#C8102E", "#E8B600", "#141414"];

const HEX = /^#[0-9a-f]{6}$/i;

export const themeOverridesSchema = z
  .object({
    accent: z.string().regex(HEX, "Use a colour like #FF4F00").optional(),
    background: z.enum(Object.keys(BACKGROUNDS) as [BackgroundId, ...BackgroundId[]]).optional(),
    ink: z.enum(Object.keys(INKS) as [InkId, ...InkId[]]).optional(),
    font: z.enum(Object.keys(FONTS) as [FontId, ...FontId[]]).optional(),
    corners: z.enum(CORNERS).optional(),
  })
  .strict();
export type ThemeOverrides = z.infer<typeof themeOverridesSchema>;

export const parseOverrides = (raw: string | null | undefined): ThemeOverrides => {
  try {
    const parsed = themeOverridesSchema.safeParse(JSON.parse(raw || "{}"));
    return parsed.success ? parsed.data : {};
  } catch {
    return {};
  }
};

// WCAG relative luminance and contrast ratio.
const channel = (c: number) => {
  const s = c / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
};
const luminance = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return 0.2126 * channel((n >> 16) & 255) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255);
};
export const contrast = (a: string, b: string) => {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};

/** Black or white text on a colour, whichever reads better. */
export const textOn = (hex: string) => (contrast(hex, "#000000") >= contrast(hex, "#FFFFFF") ? "#000000" : "#FFFFFF");

export type ResolvedTheme = ShopTemplate["theme"] & { corners: Corners };

/** The template's look with the owner's choices applied. */
export const resolveTheme = (base: ShopTemplate["theme"], o: ThemeOverrides): ResolvedTheme => {
  const bg = o.background ? BACKGROUNDS[o.background] : null;
  const accent = o.accent ?? base.colors.accent;
  return {
    font: o.font ?? base.font,
    corners: o.corners ?? "square",
    colors: {
      canvas: bg?.canvas ?? base.colors.canvas,
      paper: bg?.paper ?? base.colors.paper,
      muted: bg?.muted ?? base.colors.muted,
      rule: bg?.rule ?? base.colors.rule,
      ink: o.ink ? INKS[o.ink].hex : base.colors.ink,
      accent,
      accentInk: o.accent ? textOn(accent) : base.colors.accentInk,
    },
  };
};

/** A plain note when the accent is hard to tell from the background (still allowed). */
export const accentWarning = (accent: string, canvas: string) =>
  contrast(accent, canvas) < 1.6
    ? "This accent is close to the background, so buttons and the footer won't stand out. A stronger colour works better."
    : "";
