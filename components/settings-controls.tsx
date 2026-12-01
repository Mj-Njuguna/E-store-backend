"use client";

import { cn } from "@/lib/utils";

/** Accessible on/off switch styled with the admin tokens. */
export const Switch = ({
  checked,
  onChange,
  disabled,
  label,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  disabled?: boolean;
  label: string;
}) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={label}
    disabled={disabled}
    onClick={() => onChange(!checked)}
    className={cn(
      "relative inline-flex h-6 w-11 shrink-0 items-center border border-foreground transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:opacity-50",
      checked ? "bg-brand" : "bg-card"
    )}
  >
    <span
      className={cn(
        "inline-block h-4 w-4 bg-foreground transition-transform",
        checked ? "translate-x-6" : "translate-x-1"
      )}
    />
  </button>
)

/** A row of mutually exclusive options, as one radio group. */
export const Segmented = <T extends string>({
  value,
  onChange,
  options,
  disabled,
  label,
}: {
  value: T;
  onChange: (value: T) => void;
  options: { value: T; label: string }[];
  disabled?: boolean;
  label: string;
}) => (
  <div role="radiogroup" aria-label={label} className="inline-flex border border-foreground">
    {options.map((o, i) => (
      <button
        key={o.value}
        type="button"
        role="radio"
        aria-checked={value === o.value}
        disabled={disabled}
        onClick={() => onChange(o.value)}
        className={cn(
          "px-4 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring disabled:opacity-50",
          i > 0 && "border-l border-foreground",
          value === o.value ? "bg-foreground text-background" : "bg-card hover:bg-muted"
        )}
      >
        {o.label}
      </button>
    ))}
  </div>
)

/** One settings group: title and explanation on the left, fields on the right. */
export const Section = ({
  title,
  description,
  children,
  footer,
}: {
  title: string;
  description: string;
  children: React.ReactNode;
  /** Optional save (or other) action shown under the fields: each section can save on its own. */
  footer?: React.ReactNode;
}) => (
  <section className="grid gap-6 border-t border-border py-8 lg:grid-cols-[18rem_1fr]">
    <div>
      <h2 className="text-lg font-bold">{title}</h2>
      <p className="mt-1 text-sm text-muted-foreground">{description}</p>
    </div>
    <div className="space-y-6">
      {children}
      {footer}
    </div>
  </section>
)

