"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, Check, Info } from "lucide-react";

import { cn } from "@/lib/utils";

/**
 * Plain feedback on an uploaded logo, so owners know what the shop will do
 * with it and what to change: too large (we shrink it), too small (may look
 * soft), a solid background (offer to remove it), an extreme shape. The logo
 * is shown at most 240px tall, from a copy shrunk to 2000px (lib/logo.ts).
 */
type Kind = "logo" | "symbol" | "light" | "favicon";
type Note = { tone: "ok" | "info" | "warn"; text: string };

const isCloudinary = (url: string) => /^https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\//.test(url);

/** Size from Cloudinary's info endpoint (a few hundred bytes, not the image). */
const useSize = (url: string) => {
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  useEffect(() => {
    setSize(null);
    if (!isCloudinary(url)) return undefined;
    const controller = new AbortController();
    fetch(url.replace("/image/upload/", "/image/upload/fl_getinfo/"), { signal: controller.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((info) => {
        const width = Number(info?.input?.width);
        const height = Number(info?.input?.height);
        if (width > 0 && height > 0) setSize({ width, height });
      })
      .catch(() => {});
    return () => controller.abort();
  }, [url]);
  return size;
};

/**
 * Whether the image sits on a solid colour: the four corners of a tiny copy
 * are fully opaque and nearly the same colour. Null until known.
 */
const useSolidBackground = (url: string) => {
  const [solid, setSolid] = useState<boolean | null>(null);
  useEffect(() => {
    setSolid(null);
    if (!isCloudinary(url)) return;
    const img = new window.Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      try {
        const canvas = document.createElement("canvas");
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        if (!ctx) return;
        ctx.drawImage(img, 0, 0);
        const w = img.width - 1;
        const h = img.height - 1;
        const px = [[0, 0], [w, 0], [0, h], [w, h]].map(([x, y]) => ctx.getImageData(x, y, 1, 1).data);
        const opaque = px.every((p) => p[3] > 250);
        const same = px.every((p) => Math.abs(p[0] - px[0][0]) + Math.abs(p[1] - px[0][1]) + Math.abs(p[2] - px[0][2]) < 30);
        setSolid(opaque && same);
      } catch {
        setSolid(null);
      }
    };
    img.src = url.replace("/image/upload/", "/image/upload/c_fit,w_64,h_64,f_png/");
  }, [url]);
  return solid;
};

export const LogoUploadNotes = ({ url, kind, knockout = false }: { url: string; kind: Kind; knockout?: boolean }) => {
  const size = useSize(url);
  const solid = useSolidBackground(url);
  if (!url || !size) return null;

  const { width, height } = size;
  const ratio = width / height;
  const mp = (width * height) / 1_000_000;
  const notes: Note[] = [];

  if (kind === "favicon") {
    if (Math.min(width, height) < 64) notes.push({ tone: "warn", text: `Only ${width} × ${height}px: it may look blurry. Use at least 64 × 64, ideally 512 × 512.` });
    if (Math.abs(ratio - 1) > 0.05) notes.push({ tone: "info", text: "Not square: it will be fitted into a square with see-through edges." });
  } else {
    if (width > 2000 || height > 2000 || mp > 25) {
      notes.push({ tone: "info", text: `Large file (${width} × ${height}px). The shop uses a copy shrunk to 2000px, so there's nothing to do.` });
    }
    if (height < 240) notes.push({ tone: "warn", text: `Only ${height}px tall: it may look soft on sharp screens. Upload one at least 240px tall.` });
    if (kind === "logo" && ratio > 6) notes.push({ tone: "warn", text: `Very wide (${ratio.toFixed(1)}:1): it will look small in the header. Turn on "Crop empty edges", or use a more compact version.` });
    if (kind === "logo" && ratio < 0.8) notes.push({ tone: "info", text: "Taller than it is wide: the Symbol style suits square marks better." });
    if (solid && !knockout && kind !== "light") {
      notes.push({
        tone: "warn",
        text: /\.jpe?g($|\?)/i.test(url)
          ? 'It has a solid background (JPEG files can\'t be see-through). Turn on "Remove background colour", or upload a PNG with a transparent background.'
          : 'It has a solid background colour. Turn on "Remove background colour", or upload a PNG with a transparent background.',
      });
    }
  }
  if (notes.length === 0) notes.push({ tone: "ok", text: `${width} × ${height}px. Looks good.` });

  return (
    <ul className="space-y-1.5 text-sm" aria-live="polite">
      {notes.map((n) => (
        <li key={n.text} className={cn("flex items-start gap-2", n.tone === "warn" ? "font-medium" : "text-muted-foreground")}>
          {n.tone === "ok" ? (
            <Check className="mt-0.5 h-4 w-4 shrink-0 text-status-good-text dark:text-status-good" aria-hidden="true" />
          ) : n.tone === "warn" ? (
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
          ) : (
            <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          )}
          <span>{n.text}</span>
        </li>
      ))}
    </ul>
  );
};
