"use client";

import { useEffect, useState } from "react";
import Image from "next/image";

import { cn } from "@/lib/utils";

/**
 * The storefront banner's rules (storefront components/billboard-media.jsx),
 * so the admin preview matches what shoppers see. On desktop the banner is
 * full width (up to 1360px) and at most 512px tall: an image at least
 * 1360:512 wide fills it, anything narrower is centred with blurred sides.
 * On phones it always takes the image's own shape.
 */
const DESKTOP_WIDTH = 1360;
const DESKTOP_MAX_HEIGHT = 512;
const FILL_RATIO = DESKTOP_WIDTH / DESKTOP_MAX_HEIGHT; // about 2.66:1
export const RECOMMENDED = { width: 2880, height: 960 };

/** Same small pre-blurred copy the storefront uses for the sides. */
const blurredUrl = (url: string) => url.replace("/image/upload/", "/image/upload/e_blur:800,w_400/");

const Frame = ({ url, ratio, frameRatio, className }: { url: string; ratio: number; frameRatio: number; className?: string }) => (
  <div
    style={{ aspectRatio: String(frameRatio) }}
    className={cn("relative w-full overflow-hidden bg-[#ECEEEE] outline outline-1 -outline-offset-1 outline-foreground", className)}
  >
    {frameRatio > ratio + 0.01 && (
      <Image src={blurredUrl(url)} alt="" fill sizes="300px" aria-hidden="true" className="scale-110 object-cover opacity-70 blur-xl" />
    )}
    <Image src={url} alt="" fill sizes="(min-width: 1024px) 900px, 100vw" className="object-contain" />
  </div>
);

/** An image's real pixel size from Cloudinary's info endpoint (a few hundred bytes, not the image). */
export const useImageSize = (url: string | undefined) => {
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  useEffect(() => {
    setSize(null);
    if (!url || !/^https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\//.test(url)) return undefined;
    const controller = new AbortController();
    fetch(url.replace("/image/upload/", "/image/upload/fl_getinfo/"), { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((info) => {
        // Size as delivered (after any transformation in the address); "input" is the original.
        const width = Number(info?.output?.width ?? info?.input?.width);
        const height = Number(info?.output?.height ?? info?.input?.height);
        if (width > 0 && height > 0) setSize({ width, height });
      })
      .catch(() => {});
    return () => controller.abort();
  }, [url]);
  return size;
};

/** Width of the banner on a typical phone (390px screen, 16px margins). */
const PHONE_WIDTH = 358;

export const BillboardPreview = ({ url, phoneUrl }: { url: string; phoneUrl?: string }) => {
  const size = useImageSize(url);
  const phoneSize = useImageSize(phoneUrl);
  const phoneRatio = phoneSize ? phoneSize.width / phoneSize.height : 1.5;
  const ratio = size ? size.width / size.height : FILL_RATIO;
  const fills = ratio >= FILL_RATIO - 0.01;
  const sideFill = fills ? 0 : Math.round((DESKTOP_WIDTH - DESKTOP_MAX_HEIGHT * ratio) / 2);

  return (
    <div className="space-y-3">
      <div className="grid items-end gap-4 lg:grid-cols-[minmax(0,1fr)_11rem]">
        <figure className="space-y-1.5">
          <Frame url={url} ratio={ratio} frameRatio={Math.max(ratio, FILL_RATIO)} />
          <figcaption className="text-xs text-muted-foreground">Desktop, as shoppers see it</figcaption>
        </figure>
        <figure className="space-y-1.5">
          {phoneUrl ? (
            <Frame url={phoneUrl} ratio={phoneRatio} frameRatio={phoneRatio} />
          ) : (
            <Frame url={url} ratio={ratio} frameRatio={ratio} />
          )}
          <figcaption className="text-xs text-muted-foreground">
            {phoneUrl ? "Phone: your phone image" : `Phone: this banner, about ${Math.round(PHONE_WIDTH / ratio)}px tall`}
          </figcaption>
        </figure>
      </div>
      {size && (
        <p className={cn("text-sm", fills ? "text-muted-foreground" : "font-medium")}>
          {size.width} × {size.height}px ({ratio.toFixed(2)}:1).{" "}
          {fills
            ? "Fills the banner on desktop."
            : `Narrower than the banner: on desktop the whole image shows, with about ${sideFill}px of blurred fill on each side. For an exact fit, upload ${RECOMMENDED.width} × ${RECOMMENDED.height} (3:1).`}
          {size.width < 2000 && " It may look soft on large screens: use at least 2000px wide."}
        </p>
      )}
    </div>
  );
};

/**
 * The optional phone image (shown under 640px instead of the banner), at
 * phone width with its height there and advice.
 */
export const PhoneImagePreview = ({ url, bannerUrl }: { url: string; bannerUrl?: string }) => {
  const size = useImageSize(url);
  const banner = useImageSize(bannerUrl);
  const ratio = size ? size.width / size.height : 1.5;
  const tall = Math.round(PHONE_WIDTH / ratio);
  const bannerTall = banner ? Math.round(PHONE_WIDTH / (banner.width / banner.height)) : null;
  return (
    <div className="flex flex-wrap items-end gap-4">
      <figure className="w-[15rem] space-y-1.5">
        <Frame url={url} ratio={ratio} frameRatio={ratio} />
        <figcaption className="text-xs text-muted-foreground">Phone, as shoppers see it</figcaption>
      </figure>
      {size && (
        <p className="max-w-sm text-sm text-muted-foreground">
          {size.width} × {size.height}px ({ratio.toFixed(2)}:1): about {tall}px tall on phones
          {bannerTall ? ` (the banner alone is ${bannerTall}px)` : ""}.{" "}
          {ratio > 2.2
            ? "That's about as wide as the desktop banner: a 3:2 image (1080 × 720) shows twice as tall."
            : ratio < 1
              ? "Taller than it is wide, so it fills most of the phone screen: 3:2 (1080 × 720) is recommended."
              : ""}
          {size.width < 1000 && " It may look soft on sharp phone screens: use at least 1080px wide."}
        </p>
      )}
    </div>
  );
};
