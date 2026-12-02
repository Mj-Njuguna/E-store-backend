/**
 * Store logo: style options, initials and Cloudinary delivery URLs.
 * The storefront has a JS copy of `initialsOf` (lib/logo.js); keep them in step.
 */

export const LOGO_STYLES = ["box", "wordmark", "monogram", "symbol", "image"] as const;
export type LogoStyle = (typeof LOGO_STYLES)[number];

export const LOGO_STYLE_INFO: Record<LogoStyle, { label: string; hint: string }> = {
  box: { label: "Box label", hint: "Your name in a ruled box with a strip in your accent colour, like the end of a shoebox." },
  wordmark: { label: "Wordmark", hint: "Your name set extra wide, closed by a square in your accent colour." },
  monogram: { label: "Monogram", hint: "Initials in a black square, then your name." },
  symbol: { label: "Symbol and name", hint: "Your uploaded icon beside your name." },
  image: { label: "Logo only", hint: "Your uploaded logo on its own." },
};

/** Styles that need an uploaded image. */
export const IMAGE_STYLES: readonly LogoStyle[] = ["symbol", "image"];

export const LOGO_SIZES = ["sm", "md", "lg"] as const;
export type LogoSize = (typeof LOGO_SIZES)[number];
export const LOGO_SIZE_LABELS: Record<LogoSize, string> = { sm: "Small", md: "Medium", lg: "Large" };
/** Multiplier applied to the whole mark. */
export const LOGO_SCALE: Record<LogoSize, number> = { sm: 0.85, md: 1, lg: 1.2 };

export const LOGO_FOOTERS = ["same", "white", "custom"] as const;
export type LogoFooter = (typeof LOGO_FOOTERS)[number];

export const isLogoStyle = (v: unknown): v is LogoStyle =>
  typeof v === "string" && (LOGO_STYLES as readonly string[]).includes(v);

/** "Nairobi Kicks" -> "NK", "Sneakers" -> "SN". */
export const initialsOf = (name: string): string => {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "E";
  const letters = words.length > 1 ? words[0][0] + words[1][0] : words[0].slice(0, 2);
  return letters.toUpperCase();
};

const CLOUDINARY = /^(https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\/)(.+)$/;

/**
 * Delivery URL for an uploaded logo. Cloudinary images are shrunk first
 * (effects refuse files over 25 megapixels), then optionally made
 * transparent and trimmed of empty edges, then sized. Other hosts pass through.
 */
export const logoImageUrl = (
  url: string,
  { trim = true, knockout = false, height = 240, square = false }: { trim?: boolean; knockout?: boolean; height?: number; square?: boolean } = {}
): string => {
  const match = url.match(CLOUDINARY);
  if (!match) return url;
  const steps = ["c_limit,w_2000,h_2000"];
  if (knockout) steps.push("e_make_transparent:10");
  if (trim) steps.push("e_trim:10");
  steps.push(square ? `c_pad,w_${height},h_${height},b_transparent` : `c_limit,h_${height}`, "f_png");
  return `${match[1]}${steps.join("/")}/${match[2]}`;
};
