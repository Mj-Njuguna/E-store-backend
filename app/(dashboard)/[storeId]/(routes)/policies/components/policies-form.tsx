"use client";

import { useState } from "react";
import axios from "axios";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "react-hot-toast";
import { useParams, useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { LightMarkdown } from "@/components/light-markdown";
import { POLICIES, POLICY_TEMPLATES, contactAndPoliciesSchema, type ContactAndPolicies, type PolicySlug } from "@/lib/policies";
import { cn } from "@/lib/utils";

/** "[7]" left from a template; a real link "[text](https://…)" is not a placeholder. */
const PLACEHOLDER = /\[[^\]\n]+\](?!\()/;

const CONTACT_FIELDS: { name: keyof ContactAndPolicies; label: string; placeholder?: string; hint?: string; half?: boolean }[] = [
  { name: "contactWhatsapp", label: "WhatsApp number", placeholder: "0712 345 678", hint: "The main way shoppers reach you: shown first, as a button." },
  { name: "contactHours", label: "Replies", placeholder: "9am to 8pm, every day" },
  { name: "contactPhone", label: "Phone", placeholder: "0712 345 678", half: true },
  { name: "contactEmail", label: "Email", placeholder: "hello@yourshop.co.ke", half: true },
  { name: "contactInstagram", label: "Instagram", placeholder: "@yourshop", half: true },
  { name: "contactTiktok", label: "TikTok", placeholder: "@yourshop", half: true },
  { name: "contactLocation", label: "Location", placeholder: "Nairobi" },
];

/**
 * Contact details (footer) and the Help pages (Delivery, Returns, Privacy,
 * Terms). Each page is written in light markdown with a live preview; an
 * empty page is hidden from the shop. Starter templates mark what only the
 * owner can fill in with [brackets], and saving waits until they're filled.
 */
export const PoliciesForm = ({ initialData }: { initialData: ContactAndPolicies }) => {
  const params = useParams();
  const router = useRouter();
  const [tab, setTab] = useState<PolicySlug>("delivery");
  const [loading, setLoading] = useState(false);
  const form = useForm<ContactAndPolicies>({ resolver: zodResolver(contactAndPoliciesSchema), defaultValues: initialData });
  const values = useWatch({ control: form.control });
  const current = POLICIES.find((p) => p.slug === tab)!;
  const text = (values[current.field] as string | undefined) ?? "";

  const useTemplate = () => {
    if (text.trim() && !window.confirm(`Replace the ${current.title} page with the template?`)) return;
    form.setValue(current.field, POLICY_TEMPLATES[tab], { shouldDirty: true });
  };

  const onSubmit = async (data: ContactAndPolicies) => {
    const unfilled = POLICIES.find((p) => PLACEHOLDER.test(data[p.field]));
    if (unfilled) {
      setTab(unfilled.slug);
      toast.error(`Fill in the [brackets] on the ${unfilled.title} page first.`);
      return;
    }
    try {
      setLoading(true);
      await axios.patch(`/api/stores/${params.storeId}/policies`, data);
      router.refresh();
      toast.success("Saved. The shop shows it within a minute.");
    } catch (error: any) {
      toast.error(error?.response?.data?.message ?? "Couldn't save. Try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="grid items-start gap-6 lg:grid-cols-[22rem_minmax(0,1fr)]">
        <section className="border border-border p-5">
          <h2 className="font-bold">How shoppers reach you</h2>
          <p className="mt-1 text-sm text-muted-foreground">Shown in the footer and beside the Help pages. Leave a field empty to hide it.</p>
          <div className="mt-4 grid grid-cols-2 gap-4">
            {CONTACT_FIELDS.map((f) => (
              <FormField
                key={f.name}
                control={form.control}
                name={f.name}
                render={({ field }) => (
                  <FormItem className={cn(f.half ? "col-span-1" : "col-span-2")}>
                    <FormLabel>{f.label}</FormLabel>
                    <FormControl>
                      <Input disabled={loading} placeholder={f.placeholder} {...field} />
                    </FormControl>
                    {f.hint && <FormDescription>{f.hint}</FormDescription>}
                    <FormMessage />
                  </FormItem>
                )}
              />
            ))}
          </div>
        </section>

        <section className="min-w-0 border border-border">
          <div role="tablist" aria-label="Help pages" className="flex overflow-x-auto border-b border-border">
            {POLICIES.map((p) => {
              const live = ((values[p.field] as string | undefined) ?? "").trim() !== "";
              const selected = p.slug === tab;
              return (
                <button
                  key={p.slug}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setTab(p.slug)}
                  className={cn(
                    "flex shrink-0 items-center gap-2 px-5 py-3.5 text-sm",
                    selected ? "font-bold shadow-[inset_0_-3px_0_hsl(var(--brand))]" : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {p.title}
                  <span className={cn("text-xs", live ? "text-status-good-text dark:text-status-good" : "text-muted-foreground")}>{live ? "Live" : "Empty"}</span>
                </button>
              );
            })}
          </div>
          <div className="grid md:grid-cols-2">
            <div className="border-b border-border p-5 md:border-b-0 md:border-r">
              <div className="flex items-center justify-between gap-3">
                <label htmlFor="policy-text" className="text-sm font-medium">{current.title} page</label>
                <button type="button" onClick={useTemplate} className="text-sm font-medium underline underline-offset-4 hover:text-muted-foreground">
                  Start from a template
                </button>
              </div>
              <FormField
                control={form.control}
                name={current.field}
                render={({ field }) => (
                  <FormItem className="mt-2">
                    <FormControl>
                      <textarea
                        id="policy-text"
                        disabled={loading}
                        rows={22}
                        className="w-full resize-y border border-input bg-background p-3 font-mono text-sm leading-relaxed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <p className="mt-2 text-xs text-muted-foreground">
                ## for a heading, - for a list, 1. for steps, **bold**, [text](https://…) for a link. Leave it empty to hide the page.
              </p>
              {PLACEHOLDER.test(text) && (
                <p className="mt-2 text-sm font-medium text-destructive">Fill in the [brackets] before saving.</p>
              )}
            </div>
            <div className="bg-muted/40 p-5 text-[0.9375rem] leading-relaxed" aria-live="polite">
              <p className="text-xs text-muted-foreground">Preview</p>
              <h3 className="wide mt-2 text-3xl font-black">{current.title}</h3>
              <div className="mt-3">{text.trim() ? <LightMarkdown text={text} /> : <p className="text-muted-foreground">Empty: this page is hidden from the shop.</p>}</div>
            </div>
          </div>
          <div className="flex justify-end border-t border-border px-5 py-3">
            <Button disabled={loading} type="submit">Save changes</Button>
          </div>
        </section>
      </form>
    </Form>
  );
};
