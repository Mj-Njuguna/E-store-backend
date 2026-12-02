"use client";

import { useState } from "react";
import { ShoppingBag } from "lucide-react";

import StoreLogo, { type StoreLogoData } from "@/components/store-logo";
import { FONTS, type ResolvedTheme } from "@/lib/theme";
import type { ShopTemplate } from "@/lib/templates";
import { capitalize } from "@/lib/templates";
import { cn } from "@/lib/utils";

export type PreviewProduct = { name: string; price: string; imageUrl: string; color: { name: string; value: string } };

/**
 * A slice of the real shop drawn with the theme being edited: announcement,
 * header, headline, two product cards with the template's label, the add to
 * bag button and the footer. Updates as the controls change.
 */
export const ShopPreview = ({
  theme,
  template,
  shopName,
  logo,
  products,
}: {
  theme: ResolvedTheme;
  template: ShopTemplate;
  shopName: string;
  logo: StoreLogoData;
  products: PreviewProduct[];
}) => {
  const [device, setDevice] = useState<"desktop" | "phone">("desktop");
  const c = theme.colors;
  const round = theme.corners === "rounded" ? "6px" : "0px";
  const display = `"${FONTS[theme.font].family}", system-ui, sans-serif`;
  const wide = theme.font === "archivo" ? { fontVariationSettings: '"wdth" 125' } : {};
  const footerTone = c.accentInk === "#FFFFFF" ? "dark" : "light";
  const items = template.words.items;
  const shown = products.length ? products.slice(0, 2) : [null, null];
  const phone = device === "phone";

  const label = (p: PreviewProduct | null) => {
    const colour = (
      <span className="flex items-center gap-1.5 text-[11px] font-semibold">
        <span className="h-2.5 w-2.5 rounded-full border" style={{ background: p?.color.value ?? c.muted, borderColor: c.rule }} />
        {p ? capitalize(p.color.name) : "Black"}
      </span>
    );
    if (template.card === "shoebox") {
      return (
        <div className="grid grid-cols-[auto_1fr] border-t" style={{ borderColor: c.ink }}>
          <div className="border-r pr-2 pt-1.5" style={{ borderColor: c.ink }}>
            <div className="text-[9px]" style={{ color: c.muted }}>EU</div>
            <div className="text-lg font-black leading-none" style={{ fontFamily: display, ...wide }}>41</div>
          </div>
          <div className="px-2 pt-1.5">{colour}</div>
        </div>
      );
    }
    if (template.card === "tag") {
      return (
        <div className="flex items-end gap-3 border-t border-dashed pt-1.5" style={{ borderColor: c.ink }}>
          <div>
            <div className="text-[9px]" style={{ color: c.muted }}>Size</div>
            <div className="text-lg font-black leading-none" style={{ fontFamily: display, ...wide }}>M</div>
          </div>
          {colour}
        </div>
      );
    }
    return <div className="border-t pt-1.5" style={{ borderColor: c.rule }}>{colour}</div>;
  };

  return (
    <figure className="space-y-2">
      <div className="flex items-center justify-between gap-3">
        <figcaption className="text-sm font-medium">Your shop</figcaption>
        <div role="radiogroup" aria-label="Preview size" className="inline-flex border border-foreground text-xs">
          {(["desktop", "phone"] as const).map((d, i) => (
            <button
              key={d}
              type="button"
              role="radio"
              aria-checked={device === d}
              onClick={() => setDevice(d)}
              className={cn("px-3 py-1.5 font-medium", i > 0 && "border-l border-foreground", device === d ? "bg-foreground text-background" : "bg-card hover:bg-muted")}
            >
              {d === "desktop" ? "Desktop" : "Phone"}
            </button>
          ))}
        </div>
      </div>

      {/* The shop itself, in its own colours (independent of the admin's light or dark mode). */}
      <div
        className={cn("mx-auto overflow-hidden border border-foreground transition-[max-width] duration-300", phone ? "max-w-[20rem]" : "max-w-full")}
        style={{ background: c.canvas, color: c.ink }}
      >
        <div className="px-3 py-1.5 text-center text-[11px] font-semibold" style={{ background: c.accent, color: c.accentInk }}>
          Free delivery in Nairobi this week
        </div>
        <div className="flex items-center justify-between gap-3 border-b px-3 py-2.5" style={{ borderColor: c.ink }}>
          <StoreLogo name={shopName} logo={logo} tone="light" base={phone ? 13 : 15} accent={c.accent} className="max-w-[55%]" />
          <div className="flex items-center gap-3 text-[11px] font-semibold" style={{ color: c.muted }}>
            {!phone && template.audience && <span>Male</span>}
            {!phone && template.audience && <span>Female</span>}
            {!phone && <span>{capitalize(template.words.group)}</span>}
            <span className="flex h-7 items-center gap-1 px-2" style={{ background: c.ink, color: c.paper, borderRadius: round }}>
              <ShoppingBag className="h-3 w-3" aria-hidden="true" /> 0
            </span>
          </div>
        </div>

        <div className="px-3 pb-3 pt-4">
          <p className="font-black leading-[0.95] tracking-tight" style={{ fontFamily: display, ...wide, fontSize: phone ? 22 : 30 }}>
            {template.home.heroTitle}
          </p>
          <p className="mt-1.5 text-[11px]" style={{ color: c.muted }}>
            {products.length || 8} {items} for sale
          </p>
          <div className={cn("mt-3 grid gap-2", phone ? "grid-cols-2" : "grid-cols-3")}>
            {[...shown, ...(phone ? [] : [shown[0]])].map((p, i) => (
              <div key={i} className="overflow-hidden border" style={{ background: c.paper, borderColor: c.ink, borderRadius: round }}>
                <div className="aspect-square bg-[#ECEEEE]" style={p?.imageUrl ? { backgroundImage: `url(${p.imageUrl})`, backgroundSize: "cover", backgroundPosition: "center" } : undefined} />
                <div className="space-y-1.5 p-2">
                  <div className="flex justify-between gap-2 text-[11px] font-bold">
                    <span className="truncate capitalize">{p?.name ?? "Product name"}</span>
                    <span className="shrink-0">{p?.price ?? "KSh 4,500"}</span>
                  </div>
                  {label(p)}
                </div>
              </div>
            ))}
          </div>
          <div className="mt-3 flex h-9 items-center justify-center border text-xs font-bold" style={{ background: c.accent, color: c.accentInk, borderColor: c.ink, borderRadius: round }}>
            Add to bag
          </div>
        </div>

        <div className="mt-2 px-3 pb-3 pt-4" style={{ background: c.accent, color: c.accentInk }}>
          <div className="border p-2 text-[11px] font-semibold" style={{ borderColor: c.accentInk, borderRadius: round }}>
            Talk to us on WhatsApp
          </div>
          <div className="mt-3 overflow-hidden">
            <StoreLogo name={shopName} logo={logo} tone={footerTone} base={phone ? 18 : 24} accent={c.accent} className="max-w-full" />
          </div>
        </div>
      </div>
    </figure>
  );
};
