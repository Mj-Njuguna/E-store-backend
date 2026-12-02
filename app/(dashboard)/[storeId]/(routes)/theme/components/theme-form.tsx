"use client";

import * as z from "zod";
import axios from "axios";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { toast } from "react-hot-toast";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import type { Store } from "@prisma/client";

import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Heading } from "@/components/ui/heading";
import ImageUpload from "@/components/ui/image-upload";
import StoreLogo, { LogoIcon } from "@/components/store-logo";
import { LogoUploadNotes } from "@/components/logo-upload-notes";
import { Section, Segmented, Switch } from "@/components/settings-controls";
import { cn } from "@/lib/utils";
import { themeFormSchema, toLogo } from "@/lib/storefront-settings";
import { IMAGE_STYLES, LOGO_SIZES, LOGO_SIZE_LABELS, LOGO_STYLES, LOGO_STYLE_INFO, initialsOf, isLogoStyle } from "@/lib/logo";
import type { ShopTemplate } from "@/lib/templates";
import {
  ACCENT_SUGGESTIONS,
  BACKGROUNDS,
  FONTS,
  INKS,
  accentWarning,
  contrast,
  resolveTheme,
  textOn,
  type BackgroundId,
  type FontId,
  type InkId,
  type ThemeOverrides,
} from "@/lib/theme";

import { ShopPreview, type PreviewProduct } from "./shop-preview";

type Values = z.infer<typeof themeFormSchema>;

const HEX = /^#[0-9a-f]{6}$/i;

/** One choice in a grid of tiles (radio semantics). */
const Tile = ({
  selected,
  onSelect,
  disabled,
  children,
  label,
}: {
  selected: boolean;
  onSelect: () => void;
  disabled?: boolean;
  children: React.ReactNode;
  label: string;
}) => (
  <button
    type="button"
    role="radio"
    aria-checked={selected}
    aria-label={label}
    disabled={disabled}
    onClick={onSelect}
    className={cn(
      "flex flex-col border text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:opacity-50",
      selected ? "border-foreground ring-2 ring-brand" : "border-border hover:border-foreground"
    )}
  >
    {children}
  </button>
);

/**
 * The Theme page: the shop's name and logo, and its look (accent, background,
 * text colour, font, corners) on top of the template, with a live preview.
 * Saving publishes straight to the shop.
 */
export const ThemeForm = ({
  store,
  template,
  products,
}: {
  store: Store;
  template: ShopTemplate;
  products: PreviewProduct[];
}) => {
  const params = useParams();
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const initialOverrides = (() => {
    try {
      return JSON.parse(store.themeOverrides || "{}") as ThemeOverrides;
    } catch {
      return {};
    }
  })();

  const form = useForm<Values>({
    resolver: zodResolver(themeFormSchema),
    defaultValues: {
      displayName: store.displayName,
      logoUrl: store.logoUrl,
      faviconUrl: store.faviconUrl,
      logoStyle: isLogoStyle(store.logoStyle) ? store.logoStyle : "box",
      logoMonogram: store.logoMonogram,
      logoSize: (LOGO_SIZES as readonly string[]).includes(store.logoSize) ? (store.logoSize as Values["logoSize"]) : "md",
      logoTrim: store.logoTrim,
      logoKnockout: store.logoKnockout,
      logoFooter: (["same", "white", "custom"] as const).find((v) => v === store.logoFooter) ?? "same",
      logoDarkUrl: store.logoDarkUrl,
      themeOverrides: initialOverrides,
    },
  });

  const v = form.watch();
  const overrides = v.themeOverrides ?? {};
  const theme = resolveTheme(template.theme, overrides);
  const shopName = v.displayName || store.name || "E-Shop";
  const logo = toLogo({ ...store, ...v });
  const usesImage = IMAGE_STYLES.includes(v.logoStyle);
  const [accentDraft, setAccentDraft] = useState(theme.colors.accent);

  const setOverride = <K extends keyof ThemeOverrides>(key: K, value: ThemeOverrides[K]) => {
    form.setValue("themeOverrides", { ...form.getValues("themeOverrides"), [key]: value }, { shouldDirty: true });
  };
  const setAccent = (hex: string) => {
    setAccentDraft(hex);
    if (HEX.test(hex)) setOverride("accent", hex.toUpperCase());
  };
  const resetLook = () => {
    form.setValue("themeOverrides", {}, { shouldDirty: true });
    setAccentDraft(template.theme.colors.accent);
  };

  const onSubmit = async (data: Values) => {
    try {
      setLoading(true);
      await axios.patch(`/api/stores/${params.storeId}`, data);
      form.reset(data);
      router.refresh();
      toast.success("Theme saved. Your shop shows it now.");
    } catch (error: any) {
      toast.error(error?.response?.data?.message ?? "The theme wasn't saved. Try again.");
    } finally {
      setLoading(false);
    }
  };

  const accentText = textOn(theme.colors.accent);
  const warning = accentWarning(theme.colors.accent, theme.colors.canvas);
  const customised = Object.keys(overrides).length > 0;

  return (
    <>
      {/* The five shop fonts, for the tiles and the preview (admin only). */}
      {/* eslint-disable-next-line @next/next/no-page-custom-font */}
      <link
        rel="stylesheet"
        href={`https://fonts.googleapis.com/css2?${Object.values(FONTS).map((f) => `family=${f.google}`).join("&")}&display=swap`}
      />
      <Heading title="Theme" description="How your shop looks: its name and logo, colours, type and corners. Saving shows it to shoppers straight away." />

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="grid items-start gap-x-10 xl:grid-cols-[minmax(0,1fr)_26rem]">
          <div className="min-w-0">
            <Section title="Logo" description="How your shop is named and marked in the header, footer and browser tab. The first three styles are drawn from your shop name, so no file is needed.">
              <FormField
                control={form.control}
                name="displayName"
                render={({ field }) => (
                  <FormItem className="max-w-md">
                    <FormLabel>Shop name</FormLabel>
                    <FormControl>
                      <Input disabled={loading} placeholder={store.name || "E-Shop"} {...field} />
                    </FormControl>
                    <FormDescription>Shown to shoppers. Leave empty to use the store name.</FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="logoStyle"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel id="logo-style-label">Style</FormLabel>
                    <div role="radiogroup" aria-labelledby="logo-style-label" className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-3">
                      {LOGO_STYLES.map((style) => {
                        const needsUpload = IMAGE_STYLES.includes(style) && !v.logoUrl;
                        return (
                          <Tile key={style} label={LOGO_STYLE_INFO[style].label} selected={field.value === style} disabled={loading} onSelect={() => field.onChange(style)}>
                            <span className="flex h-20 items-center overflow-hidden px-4" style={{ background: theme.colors.canvas }}>
                              {needsUpload ? (
                                <span className="text-sm" style={{ color: theme.colors.muted }}>Upload a file to use this style</span>
                              ) : (
                                <StoreLogo name={shopName} logo={{ ...logo, style }} tone="light" base={18} accent={theme.colors.accent} className="max-w-full" />
                              )}
                            </span>
                            <span className="border-t border-border p-3">
                              <span className="block text-sm font-bold">{LOGO_STYLE_INFO[style].label}</span>
                              <span className="mt-0.5 block text-xs text-muted-foreground">{LOGO_STYLE_INFO[style].hint}</span>
                            </span>
                          </Tile>
                        );
                      })}
                    </div>
                    <FormMessage />
                  </FormItem>
                )}
              />
              {v.logoStyle === "monogram" && (
                <FormField
                  control={form.control}
                  name="logoMonogram"
                  render={({ field }) => (
                    <FormItem className="max-w-[12rem]">
                      <FormLabel>Letters</FormLabel>
                      <FormControl>
                        <Input disabled={loading} maxLength={3} placeholder={initialsOf(shopName)} {...field} onChange={(e) => field.onChange(e.target.value.toUpperCase())} />
                      </FormControl>
                      <FormDescription>Up to 3. Leave empty to use your initials.</FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              )}
              {usesImage && (
                <div className="space-y-6 border-l-2 border-brand pl-5">
                  <FormField
                    control={form.control}
                    name="logoUrl"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>{v.logoStyle === "symbol" ? "Symbol" : "Logo file"}</FormLabel>
                        <FormControl>
                          <ImageUpload variant="logo" label={field.value ? "Replace file" : "Upload a file"} value={field.value ? [field.value] : []} disabled={loading} onChange={(url) => field.onChange(url)} onRemove={() => field.onChange("")} />
                        </FormControl>
                        <FormDescription>
                          {v.logoStyle === "symbol"
                            ? "A square mark: PNG or SVG with a transparent background, at least 240 × 240px."
                            : "A wide logo: PNG or SVG with a transparent background, about 1200 × 300px."}
                        </FormDescription>
                        {field.value && <LogoUploadNotes url={field.value} kind={v.logoStyle === "symbol" ? "symbol" : "logo"} knockout={v.logoKnockout} />}
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <div className="grid max-w-xl gap-4">
                    <FormField
                      control={form.control}
                      name="logoTrim"
                      render={({ field }) => (
                        <FormItem className="flex items-start justify-between gap-6 space-y-0">
                          <div>
                            <FormLabel>Crop empty edges</FormLabel>
                            <FormDescription>Removes blank space around the logo so it fills its spot.</FormDescription>
                          </div>
                          <Switch checked={field.value} onChange={field.onChange} disabled={loading} label="Crop empty edges" />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="logoKnockout"
                      render={({ field }) => (
                        <FormItem className="flex items-start justify-between gap-6 space-y-0">
                          <div>
                            <FormLabel>Remove background colour</FormLabel>
                            <FormDescription>For a logo on a solid white or black box. Parts of the logo in the same colour become see-through too.</FormDescription>
                          </div>
                          <Switch checked={field.value} onChange={field.onChange} disabled={loading} label="Remove background colour" />
                        </FormItem>
                      )}
                    />
                  </div>
                  <FormField
                    control={form.control}
                    name="logoFooter"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>On the footer</FormLabel>
                        <div>
                          <Segmented
                            value={field.value}
                            onChange={field.onChange}
                            disabled={loading}
                            label="Logo on the footer"
                            options={[
                              { value: "same", label: "As uploaded" },
                              { value: "white", label: "All white" },
                              { value: "custom", label: "Light version" },
                            ]}
                          />
                        </div>
                        <FormDescription>The footer is your accent colour. If the logo gets lost on it, show it in white or upload a light version.</FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  {v.logoFooter === "custom" && (
                    <FormField
                      control={form.control}
                      name="logoDarkUrl"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Light version</FormLabel>
                          <FormControl>
                            <ImageUpload variant="logo" label={field.value ? "Replace file" : "Upload a file"} value={field.value ? [field.value] : []} disabled={loading} onChange={(url) => field.onChange(url)} onRemove={() => field.onChange("")} />
                          </FormControl>
                          {field.value && <LogoUploadNotes url={field.value} kind="light" />}
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  )}
                </div>
              )}
              <FormField
                control={form.control}
                name="logoSize"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Size</FormLabel>
                    <div>
                      <Segmented value={field.value} onChange={field.onChange} disabled={loading} label="Logo size" options={LOGO_SIZES.map((s) => ({ value: s, label: LOGO_SIZE_LABELS[s] }))} />
                    </div>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="faviconUrl"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Browser tab icon</FormLabel>
                    <div className="flex items-center gap-3 text-sm text-muted-foreground">
                      <span className="flex items-center gap-2 border border-border bg-card py-1.5 pl-2 pr-4 text-foreground">
                        {field.value || logo.iconUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={field.value || logo.iconUrl} alt="" className="h-4 w-4 object-contain" />
                        ) : (
                          <LogoIcon logo={logo} name={shopName} size={16} accent={theme.colors.accent} />
                        )}
                        <span className="max-w-[10rem] truncate text-xs">{shopName}</span>
                      </span>
                      {field.value ? "Your icon" : "Made from your logo"}
                    </div>
                    <FormControl>
                      <ImageUpload variant="logo" label={field.value ? "Replace icon" : "Upload an icon"} value={field.value ? [field.value] : []} disabled={loading} onChange={(url) => field.onChange(url)} onRemove={() => field.onChange("")} />
                    </FormControl>
                    <FormDescription>Optional: a square image, ideally 512 × 512px.</FormDescription>
                    {field.value && <LogoUploadNotes url={field.value} kind="favicon" />}
                    <FormMessage />
                  </FormItem>
                )}
              />
            </Section>

            <Section title="Colours" description="Your accent is used for buttons, highlights and the footer. Background and text tones are chosen so every page stays easy to read.">
              <div className="space-y-3">
                <p className="text-sm font-medium" id="accent-label">Accent</p>
                <div className="flex flex-wrap items-center gap-4">
                  <label className="relative flex h-16 w-28 cursor-pointer items-end border border-foreground p-2 text-xs font-bold focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2" style={{ background: theme.colors.accent, color: accentText }}>
                    <span>Aa</span>
                    <input type="color" aria-labelledby="accent-label" value={theme.colors.accent} disabled={loading} onChange={(e) => setAccent(e.target.value)} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" />
                  </label>
                  <div className="space-y-1.5">
                    <Input value={accentDraft} disabled={loading} onChange={(e) => setAccent(e.target.value.trim())} aria-label="Accent colour code" className="w-32 font-mono uppercase" maxLength={7} />
                    <p className="text-xs text-muted-foreground">
                      Text on it: {accentText === "#000000" ? "black" : "white"} ({contrast(theme.colors.accent, accentText).toFixed(1)}:1)
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2" aria-label="Suggested accents">
                    {Array.from(new Set([template.theme.colors.accent, ...ACCENT_SUGGESTIONS])).map((hex) => (
                      <button key={hex} type="button" disabled={loading} onClick={() => setAccent(hex)} aria-label={`Use ${hex}`} className={cn("h-8 w-8 border border-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2", theme.colors.accent.toUpperCase() === hex.toUpperCase() && "ring-2 ring-brand ring-offset-2")} style={{ background: hex }} />
                    ))}
                  </div>
                </div>
                {!HEX.test(accentDraft) && <p className="text-sm text-destructive">Use a colour code like #FF4F00.</p>}
                {warning && <p className="text-sm font-medium">{warning}</p>}
              </div>

              <div className="space-y-3">
                <p className="text-sm font-medium" id="bg-label">Background</p>
                <div role="radiogroup" aria-labelledby="bg-label" className="grid grid-cols-2 gap-3 sm:grid-cols-3 2xl:grid-cols-5">
                  {(Object.keys(BACKGROUNDS) as BackgroundId[]).map((id) => {
                    const bg = BACKGROUNDS[id];
                    const selected = theme.colors.canvas === bg.canvas;
                    return (
                      <Tile key={id} label={bg.label} selected={selected} disabled={loading} onSelect={() => setOverride("background", id)}>
                        <span className="flex h-16 items-end p-2" style={{ background: bg.canvas }}>
                          <span className="h-6 w-10 border" style={{ background: bg.paper, borderColor: bg.rule }} />
                        </span>
                        <span className="border-t border-border p-2.5 text-sm font-bold">{bg.label}</span>
                      </Tile>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-3">
                <p className="text-sm font-medium" id="ink-label">Text</p>
                <div role="radiogroup" aria-labelledby="ink-label" className="grid max-w-xl grid-cols-3 gap-3">
                  {(Object.keys(INKS) as InkId[]).map((id) => {
                    const ink = INKS[id];
                    const selected = theme.colors.ink === ink.hex;
                    return (
                      <Tile key={id} label={ink.label} selected={selected} disabled={loading} onSelect={() => setOverride("ink", id)}>
                        <span className="flex h-14 items-center px-3 text-2xl font-black" style={{ background: theme.colors.canvas, color: ink.hex }}>Aa</span>
                        <span className="border-t border-border p-2.5">
                          <span className="block text-sm font-bold">{ink.label}</span>
                          <span className="text-xs text-muted-foreground">{contrast(ink.hex, theme.colors.canvas).toFixed(0)}:1 on your background</span>
                        </span>
                      </Tile>
                    );
                  })}
                </div>
              </div>
            </Section>

            <Section title="Type and corners" description="The font for headlines, prices and the big shop name in the footer. Body text stays plain for easy reading.">
              <div role="radiogroup" aria-label="Headline font" className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-3">
                {(Object.keys(FONTS) as FontId[]).map((id) => {
                  const f = FONTS[id];
                  return (
                    <Tile key={id} label={f.label} selected={theme.font === id} disabled={loading} onSelect={() => setOverride("font", id)}>
                      <span className="flex h-20 items-center overflow-hidden px-4 text-2xl font-extrabold leading-none tracking-tight" style={{ fontFamily: `"${f.family}"`, ...(id === "archivo" ? { fontVariationSettings: '"wdth" 125' } : {}), background: theme.colors.canvas, color: theme.colors.ink }}>
                        <span className="truncate">{shopName}</span>
                      </span>
                      <span className="border-t border-border p-2.5">
                        <span className="block text-sm font-bold">{f.label}</span>
                        <span className="text-xs text-muted-foreground">{f.note}</span>
                      </span>
                    </Tile>
                  );
                })}
              </div>
              <div className="space-y-2">
                <p className="text-sm font-medium">Corners</p>
                <Segmented
                  value={theme.corners}
                  onChange={(c) => setOverride("corners", c)}
                  disabled={loading}
                  label="Corners"
                  options={[
                    { value: "square", label: "Square" },
                    { value: "rounded", label: "Slightly rounded" },
                  ]}
                />
                <p className="text-xs text-muted-foreground">For product cards, buttons and fields.</p>
              </div>
            </Section>
          </div>

          {/* The preview stays in view while the controls scroll. */}
          <div className="border-t border-border py-8 xl:sticky xl:top-20 xl:border-t-0">
            <ShopPreview theme={theme} template={template} shopName={shopName} logo={logo} products={products} />
          </div>

          <div className="sticky bottom-0 z-10 -mx-4 flex flex-wrap items-center justify-end gap-3 border-t border-border bg-background/95 px-4 py-4 backdrop-blur sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8 xl:col-span-2">
            {customised && (
              <Button type="button" variant="outline" disabled={loading} onClick={resetLook}>
                Reset colours and type to {template.name}
              </Button>
            )}
            <Button disabled={loading || !HEX.test(accentDraft)} type="submit">
              {loading ? "Saving…" : "Save theme"}
            </Button>
          </div>
        </form>
      </Form>
    </>
  );
};
