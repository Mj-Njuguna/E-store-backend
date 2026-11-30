"use client";

import { useEffect, useState } from "react";
import axios from "axios";
import Link from "next/link";
import { toast } from "react-hot-toast";
import { useParams, useRouter } from "next/navigation";
import { Check, Circle } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { TemplatePicker } from "@/components/template-picker";
import { slugify } from "@/lib/shop-address-client";
import { TEMPLATES, type TemplateId } from "@/lib/templates";
import { cn } from "@/lib/utils";

type Values = { displayName: string; slug: string; contactWhatsapp: string; contactLocation: string; about: string; template: TemplateId };

/**
 * "Set up your shop": name, address, how shoppers reach the vendor, and what
 * they sell, then submit for the platform's approval. Shows what's still
 * missing (a brand and a product) and where the shop will live.
 */
export const OnboardingForm = ({
  initial,
  status,
  appliedAt,
  reviewNote,
  readiness,
  platformDomain,
  previewUrl,
}: {
  initial: Values;
  status: "pending" | "live" | "suspended";
  appliedAt: string | null;
  reviewNote: string;
  readiness: { products: number; categories: number; mpesa: boolean };
  platformDomain: string;
  previewUrl: string;
}) => {
  const params = useParams();
  const router = useRouter();
  const [values, setValues] = useState<Values>(initial);
  const [slugState, setSlugState] = useState<{ checking: boolean; available: boolean; reason: string }>({ checking: false, available: true, reason: "" });
  const [saving, setSaving] = useState(false);
  const slugLocked = status !== "pending";
  const set = (patch: Partial<Values>) => setValues((v) => ({ ...v, ...patch }));

  // Check the address as it's typed.
  useEffect(() => {
    if (slugLocked || !values.slug) return undefined;
    setSlugState((s) => ({ ...s, checking: true }));
    const t = setTimeout(async () => {
      try {
        const { data } = await axios.get(`/api/slug-check`, { params: { slug: values.slug, storeId: params.storeId } });
        setSlugState({ checking: false, available: data.available, reason: data.reason });
      } catch {
        setSlugState({ checking: false, available: true, reason: "" });
      }
    }, 350);
    return () => clearTimeout(t);
  }, [values.slug, slugLocked, params.storeId]);

  const save = async (submit: boolean) => {
    try {
      setSaving(true);
      await axios.patch(`/api/stores/${params.storeId}/onboarding`, { ...values, submit });
      toast.success(submit ? "Sent for approval. We'll review your shop." : "Saved.");
      router.refresh();
    } catch (error: any) {
      toast.error(error?.response?.data?.message ?? "Couldn't save. Try again.");
    } finally {
      setSaving(false);
    }
  };

  const address = platformDomain ? `${values.slug || "your-shop"}.${platformDomain}` : `${values.slug || "your-shop"}.[platform domain]`;
  const checks = [
    { done: readiness.categories > 0, label: `Add a ${TEMPLATES[values.template].words.group}`, href: `/${params.storeId}/categories/new` },
    { done: readiness.products > 0, label: values.template === "general" ? "Add a product with stock" : "Add a product with sizes and stock", href: `/${params.storeId}/products/new` },
    { done: readiness.mpesa, label: "Connect M-Pesa so shoppers can pay", href: `/${params.storeId}/mpesa` },
  ];

  return (
    <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <form
        className="space-y-6"
        onSubmit={(e) => {
          e.preventDefault();
          save(false);
        }}
      >
        <label className="block space-y-1.5">
          <span className="text-sm font-medium">Shop name</span>
          <Input
            value={values.displayName}
            disabled={saving}
            onChange={(e) => set({ displayName: e.target.value, ...(slugLocked || initial.slug ? {} : { slug: slugify(e.target.value) }) })}
            placeholder="Kicks by Joy"
          />
        </label>

        <div className="space-y-1.5">
          <label htmlFor="slug" className="text-sm font-medium">Shop address</label>
          <div className="flex items-center border border-input focus-within:ring-2 focus-within:ring-ring">
            <input
              id="slug"
              value={values.slug}
              disabled={saving || slugLocked}
              onChange={(e) => set({ slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "") })}
              className="h-10 min-w-0 flex-1 bg-background px-3 text-sm focus:outline-none disabled:opacity-60"
              aria-describedby="slug-hint"
            />
            <span className="shrink-0 px-3 text-sm text-muted-foreground">.{platformDomain || "[platform domain]"}</span>
          </div>
          <p id="slug-hint" className={cn("text-sm", !slugState.available && !slugLocked ? "text-destructive" : "text-muted-foreground")}>
            {slugLocked
              ? "Your shop is live, so its address is fixed."
              : slugState.checking
                ? "Checking…"
                : slugState.available
                  ? `Shoppers will find you at ${address}`
                  : slugState.reason}
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block space-y-1.5">
            <span className="text-sm font-medium">WhatsApp number</span>
            <Input value={values.contactWhatsapp} disabled={saving} onChange={(e) => set({ contactWhatsapp: e.target.value })} placeholder="0712 345 678" />
          </label>
          <label className="block space-y-1.5">
            <span className="text-sm font-medium">Where you&apos;re based</span>
            <Input value={values.contactLocation} disabled={saving} onChange={(e) => set({ contactLocation: e.target.value })} placeholder="Nairobi" />
          </label>
        </div>

        <TemplatePicker value={values.template} onChange={(template) => set({ template })} disabled={saving} />
        {values.template !== initial.template && status !== "pending" && (
          <p className="text-sm text-muted-foreground">
            Shoppers will see the {TEMPLATES[values.template].name} look and words once you save. Your products and sizes stay as they are.
          </p>
        )}

        <label className="block space-y-1.5">
          <span className="text-sm font-medium">Tell us about your shop</span>
          <textarea
            value={values.about}
            disabled={saving}
            onChange={(e) => set({ about: e.target.value })}
            rows={4}
            placeholder={values.template === "clothing" ? "Thrifted and new streetwear, sizes S to XXL." : values.template === "general" ? "Phone accessories and home goods." : "Original and thrifted sneakers, EU 36 to 45, mostly Nike and Adidas."}
            className="w-full resize-y border border-input bg-background p-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
          <span className="text-xs text-muted-foreground">For the platform&apos;s review. Shoppers don&apos;t see it.</span>
        </label>

        <div className="flex flex-wrap gap-3">
          <Button type="submit" variant="outline" disabled={saving}>Save</Button>
          {status === "pending" && (
            <Button type="button" disabled={saving || (!slugState.available && !slugLocked)} onClick={() => save(true)}>
              {appliedAt ? "Save and resubmit" : "Submit for approval"}
            </Button>
          )}
        </div>
      </form>

      <aside className="space-y-5 border border-border p-5">
        <div>
          <p className="text-xs text-muted-foreground">Status</p>
          <p className="wide mt-1 text-lg font-black">
            {status === "live" ? "Live" : status === "suspended" ? "Suspended" : appliedAt ? "Waiting for approval" : "Not submitted yet"}
          </p>
          {reviewNote && <p className="mt-2 text-sm">Note from the platform: {reviewNote}</p>}
        </div>
        <div>
          <p className="text-xs text-muted-foreground">Before you go live</p>
          <ul className="mt-2 space-y-2 text-sm">
            {checks.map((c) => (
              <li key={c.label} className="flex items-center gap-2">
                {c.done ? <Check className="h-4 w-4 text-status-good-text dark:text-status-good" /> : <Circle className="h-4 w-4 text-muted-foreground" />}
                {c.done ? c.label : <Link href={c.href} className="underline underline-offset-4">{c.label}</Link>}
              </li>
            ))}
          </ul>
        </div>
        {status === "live" && previewUrl && (
          <a href={previewUrl} target="_blank" rel="noopener noreferrer" className="block text-sm font-medium underline underline-offset-4">
            Open your shop
          </a>
        )}
      </aside>
    </div>
  );
};
