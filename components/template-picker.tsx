"use client";

import { TEMPLATE_IDS, TEMPLATES, type TemplateId } from "@/lib/templates";
import { cn } from "@/lib/utils";

/**
 * "What do you sell?": one card per template, with a strip of its shop
 * colours so the vendor sees roughly how the shop will look.
 */
export const TemplatePicker = ({
  value,
  onChange,
  disabled,
}: {
  value: TemplateId;
  onChange: (id: TemplateId) => void;
  disabled?: boolean;
}) => (
  <fieldset className="space-y-1.5">
    <legend className="text-sm font-medium">What do you sell?</legend>
    <div className="grid gap-2 sm:grid-cols-3">
      {TEMPLATE_IDS.map((id) => {
        const t = TEMPLATES[id];
        const c = t.theme.colors;
        const selected = value === id;
        return (
          <label
            key={id}
            className={cn(
              "flex cursor-pointer flex-col border text-sm focus-within:ring-2 focus-within:ring-ring",
              selected ? "border-foreground bg-muted" : "border-border hover:border-foreground/60",
              disabled && "cursor-not-allowed opacity-60"
            )}
          >
            <input type="radio" name="template" value={id} checked={selected} onChange={() => onChange(id)} disabled={disabled} className="sr-only" />
            {/* The shop's colours: page, card, text and accent. */}
            <span aria-hidden className="flex h-10 border-b border-border" style={{ background: c.canvas }}>
              <span className="m-2 flex flex-1 items-end justify-between px-2 pb-1" style={{ background: c.paper, color: c.ink }}>
                <span className="text-[0.625rem] font-bold leading-none">{t.sizes.system === "shoe" ? "EU 42" : t.sizes.system === "apparel" ? "M" : "Aa"}</span>
                <span className="h-2.5 w-6" style={{ background: c.accent }} />
              </span>
            </span>
            <span className="flex items-start gap-2 p-3">
              <span aria-hidden className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border border-foreground">
                {selected && <span className="h-2 w-2 rounded-full bg-foreground" />}
              </span>
              <span>
                <span className="block font-semibold">{t.name}</span>
                <span className="text-muted-foreground">{t.description}</span>
              </span>
            </span>
          </label>
        );
      })}
    </div>
  </fieldset>
);
