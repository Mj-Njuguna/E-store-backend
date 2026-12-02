/* eslint-disable @next/next/no-img-element -- logos come pre-sized from Cloudinary, at their own aspect ratio */
import { cn } from "@/lib/utils";
import { LOGO_SCALE, type LogoSize, type LogoStyle } from "@/lib/logo";

export type StoreLogoData = {
  style: LogoStyle | string;
  size: LogoSize | string;
  monogram: string;
  imageUrl: string;
  footer: string;
  darkImageUrl: string;
};

/**
 * The shop's logo, drawn the same way as on the storefront (components/store-logo.jsx there).
 * Every dimension is in em, so `fontSize` (base x the owner's size choice) scales the whole mark.
 * tone: "light" = on the concrete header, "dark" = on the black footer,
 * "auto" = follows the surrounding text colour (admin, light or dark theme).
 */
export const StoreLogo = ({
  name,
  logo,
  tone = "auto",
  base = 20,
  accent = "#FF4F00",
  className,
}: {
  name: string;
  logo: StoreLogoData;
  tone?: "light" | "dark" | "auto";
  base?: number;
  /** The shop's accent (Theme page): the box strip, wordmark square and monogram corner. */
  accent?: string;
  className?: string;
}) => {
  const scale = LOGO_SCALE[logo.size as LogoSize] ?? 1;
  const ink = tone === "light" ? "#000000" : tone === "dark" ? "#FFFFFF" : "currentColor";
  const fill = tone === "light" ? "#FFFFFF" : "transparent";
  const style = { fontSize: base * scale, color: ink };
  const wide = { fontVariationSettings: '"wdth" 125' } as const;
  const semiWide = { fontVariationSettings: '"wdth" 112' } as const;

  const image = (h: string) => {
    const src = tone === "dark" && logo.footer === "custom" && logo.darkImageUrl ? logo.darkImageUrl : logo.imageUrl;
    const white = tone === "dark" && logo.footer === "white";
    return (
      <img
        src={src}
        alt={logo.style === "image" ? name : ""}
        style={{ height: h, filter: white ? "brightness(0) invert(1)" : undefined }}
        className="block w-auto max-w-[12em] shrink-0 object-contain object-left"
      />
    );
  };

  const nameText = (
    <span style={semiWide} className="truncate font-extrabold leading-none tracking-tight">
      {name}
    </span>
  );

  if (logo.style === "image" && logo.imageUrl) {
    return <span style={style} className={cn("inline-flex items-center", className)}>{image("1.8em")}</span>;
  }

  if (logo.style === "symbol" && logo.imageUrl) {
    return (
      <span style={style} className={cn("inline-flex min-w-0 items-center gap-[0.5em]", className)}>
        {image("1.8em")}
        {nameText}
      </span>
    );
  }

  if (logo.style === "monogram") {
    return (
      <span style={style} className={cn("inline-flex min-w-0 items-center gap-[0.5em]", className)} aria-label={name}>
        <span
          aria-hidden="true"
          className="relative flex h-[1.8em] w-[1.8em] shrink-0 items-center justify-center"
          style={{ background: ink, color: tone === "light" ? "#FFFFFF" : tone === "dark" ? "#000000" : undefined }}
        >
          <span style={semiWide} className={cn("text-[0.8em] font-black tracking-tight", tone === "auto" && "text-background")}>
            {logo.monogram}
          </span>
          <span
            className="absolute right-0 top-0 h-0 w-0"
            style={{ borderTop: `0.55em solid ${accent}`, borderLeft: "0.55em solid transparent" }}
          />
        </span>
        <span aria-hidden="true" className="min-w-0">{nameText}</span>
      </span>
    );
  }

  if (logo.style === "wordmark") {
    return (
      <span style={{ ...style, ...wide, fontSize: base * scale * 1.2 }} className={cn("inline-flex min-w-0 items-baseline gap-[0.18em] font-black leading-none tracking-[-0.02em]", className)}>
        <span className="truncate">{name}</span>
        <span aria-hidden="true" className="h-[0.3em] w-[0.3em] shrink-0" style={{ background: accent }} />
      </span>
    );
  }

  // Box label (default)
  return (
    <span
      style={{ ...style, borderColor: ink, background: fill }}
      className={cn("inline-flex min-w-0 items-stretch border-2", className)}
    >
      <span style={wide} className="truncate px-[0.5em] pb-[0.15em] pt-[0.2em] font-black leading-[1.1] tracking-[-0.01em]">
        {name}
      </span>
      <span aria-hidden="true" className="w-[0.6em] shrink-0 border-l-2" style={{ borderColor: ink, background: accent }} />
    </span>
  );
};

export default StoreLogo;

/**
 * The generated browser-tab icon (the storefront draws the real one as a PNG at /brand-icon).
 * Shown in admin previews only.
 */
export const LogoIcon = ({ logo, name, size = 40, accent = "#FF4F00" }: { logo: StoreLogoData; name: string; size?: number; accent?: string }) => {
  const semiWide = { fontVariationSettings: '"wdth" 112' } as const;
  const letter = (logo.style === "monogram" ? logo.monogram : name.trim()[0] ?? "E").toUpperCase();
  if (logo.style === "box") {
    return (
      <span style={{ width: size, height: size, borderWidth: size / 16 }} className="flex shrink-0 items-stretch border-solid border-black bg-white text-black">
        <span style={{ ...semiWide, fontSize: size * 0.47 }} className="flex flex-1 items-center justify-center font-black">{letter}</span>
        <span className="border-solid border-black" style={{ width: size * 0.19, borderLeftWidth: size / 16, background: accent }} />
      </span>
    );
  }
  return (
    <span style={{ width: size, height: size }} className="relative flex shrink-0 items-center justify-center bg-black text-white">
      <span style={{ ...semiWide, fontSize: size * (letter.length > 1 ? 0.42 : 0.53) }} className="font-black tracking-tight">{letter}</span>
      {logo.style === "monogram" ? (
        <span className="absolute right-0 top-0 h-0 w-0" style={{ borderTop: `${size * 0.31}px solid ${accent}`, borderLeft: `${size * 0.31}px solid transparent` }} />
      ) : (
        <span className="absolute" style={{ right: size * 0.125, bottom: size * 0.125, width: size * 0.14, height: size * 0.14, background: accent }} />
      )}
    </span>
  );
};
