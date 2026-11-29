import * as z from "zod";
import type { Store } from "@prisma/client";

/**
 * Help pages and contact details. Each store writes its own (light markdown:
 * ## headings, - lists, 1. steps, **bold**, [links](https://…)). An empty
 * policy is left out of the shop.
 */
export const POLICIES = [
  { slug: "delivery", title: "Delivery", field: "policyDelivery" },
  { slug: "returns", title: "Returns", field: "policyReturns" },
  { slug: "privacy", title: "Privacy", field: "policyPrivacy" },
  { slug: "terms", title: "Terms", field: "policyTerms" },
] as const;

export type PolicySlug = (typeof POLICIES)[number]["slug"];
export const isPolicySlug = (value: unknown): value is PolicySlug =>
  typeof value === "string" && POLICIES.some((p) => p.slug === value);

/** Starting points the owner edits; [brackets] mark what only they can fill in. */
export const POLICY_TEMPLATES: Record<PolicySlug, string> = {
  delivery: `We deliver across Kenya. You pay for your pairs with M-Pesa at checkout; delivery is arranged once your payment is confirmed.

## Nairobi
- Delivered in [1 to 2] days by rider.
- Delivery costs [KSh 300].

## Rest of Kenya
- Sent to your nearest pick-up point in [2 to 4] days.
- Delivery costs [KSh 400].

## Collect in person
Pick up from [your shop or meeting point], [days and hours].

We WhatsApp you when your pair is on its way.`,
  returns: `Every pair is one size and one colour, so check the EU size before you pay. If something isn't right, here's what happens.

## When you can return a pair
- Within [7] days of delivery.
- Unworn, with the original box and tags.
- With your M-Pesa receipt number.

## How to return it
1. WhatsApp us your receipt number and a photo of the pair.
2. We confirm and tell you where to drop it.
3. We refund to your M-Pesa number within [3] days of receiving it.

## Wrong size or wrong pair
If we sent something different from your order, we pay for the return and send the right pair if we have it.`,
  privacy: `This page explains what we collect when you shop with [Store name], and why. We follow Kenya's Data Protection Act, 2019.

## What we collect
- Your name and email, from your sign-in.
- Your M-Pesa phone number, to send the payment prompt and your receipt.
- Your delivery details, to get your order to you.
- Your order history.

## What we don't do
- We never see or store your M-Pesa PIN.
- We don't sell your details to anyone.

## Who we share it with
Only those needed to complete your order: Safaricom (M-Pesa payments) and our delivery partner.

## Your choices
To see, correct or delete your details, contact us at [email] or on WhatsApp.`,
  terms: `These terms apply when you buy from [Store name].

## Prices and payment
- Prices are in Kenya shillings and include VAT where it applies.
- You pay with M-Pesa. Your order is placed once the payment is confirmed.

## Your order
- Each listing shows the sizes in stock. If a pair sells out while you pay, we refund you in full.
- We may cancel an order we can't fulfil and refund you in full.

## Delivery and returns
See our Delivery and Returns pages.

## Contact
[Store name], [location]. WhatsApp [number].`,
};

const handle = z
  .string()
  .trim()
  .max(60)
  .transform((v) => v.replace(/^@/, "").replace(/^https?:\/\/(www\.)?(instagram\.com|tiktok\.com)\/@?/i, "").replace(/\/.*$/, ""))
  .refine((v) => v === "" || /^[A-Za-z0-9._]{1,30}$/.test(v), "Use the handle only, like @yourshop");

const kenyanPhone = z
  .string()
  .trim()
  .max(20)
  .refine((v) => v === "" || toKenyanMsisdn(v) !== null, "Use a Kenyan number like 0712 345 678");

const policyText = z.string().max(20000, "Keep each page under 20,000 characters");

/** PATCH /api/stores/[storeId]/policies */
export const contactAndPoliciesSchema = z.object({
  contactWhatsapp: kenyanPhone,
  contactHours: z.string().trim().max(60),
  contactPhone: kenyanPhone,
  contactEmail: z.string().trim().max(120).refine((v) => v === "" || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), "Enter an email like hello@yourshop.co.ke"),
  contactInstagram: handle,
  contactTiktok: handle,
  contactLocation: z.string().trim().max(80),
  policyDelivery: policyText,
  policyReturns: policyText,
  policyPrivacy: policyText,
  policyTerms: policyText,
});

export type ContactAndPolicies = z.infer<typeof contactAndPoliciesSchema>;

/** "0712 345 678", "+254712345678", "254712345678" -> "254712345678"; null if not a Kenyan mobile or landline. */
export function toKenyanMsisdn(value: string): string | null {
  const digits = value.replace(/[^\d+]/g, "");
  const m = /^(?:\+?254|0)?([17]\d{8}|[2-6]\d{7,8})$/.exec(digits);
  return m ? `254${m[1]}` : null;
}

/** What the storefront needs: ready-made links, and only the pages that have text. */
export const toPublicContact = (store: Store) => {
  const whatsapp = toKenyanMsisdn(store.contactWhatsapp);
  const phone = toKenyanMsisdn(store.contactPhone);
  return {
    whatsapp: whatsapp ? { display: store.contactWhatsapp, href: `https://wa.me/${whatsapp}` } : null,
    hours: store.contactHours,
    phone: phone ? { display: store.contactPhone, href: `tel:+${phone}` } : null,
    email: store.contactEmail ? { display: store.contactEmail, href: `mailto:${store.contactEmail}` } : null,
    instagram: store.contactInstagram ? { display: `@${store.contactInstagram}`, href: `https://www.instagram.com/${store.contactInstagram}` } : null,
    tiktok: store.contactTiktok ? { display: `@${store.contactTiktok}`, href: `https://www.tiktok.com/@${store.contactTiktok}` } : null,
    location: store.contactLocation,
  };
};

export const publishedPolicies = (store: Store) =>
  POLICIES.filter((p) => store[p.field].trim() !== "").map(({ slug, title }) => ({ slug, title }));
