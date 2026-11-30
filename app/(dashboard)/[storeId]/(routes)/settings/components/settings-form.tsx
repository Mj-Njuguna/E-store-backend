"use client"

import { useAdminTemplate } from "@/components/admin-template";

import * as z from "zod"
import axios from "axios"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { toast } from "react-hot-toast"
import { ArrowDown, ArrowUp, Trash } from "lucide-react"
import { Store } from "@prisma/client"
import { useParams, useRouter } from "next/navigation"
import { useState } from "react"

import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Heading } from "@/components/ui/heading"
import ImageUpload from "@/components/ui/image-upload"
import StoreLogo, { LogoIcon } from "@/components/store-logo"
import { AlertModal } from "@/components/modals/alert-modal"
import { cn } from "@/lib/utils"
import {
  DEFAULT_HERO_TEXT,
  DEFAULT_HERO_TITLE,
  HOME_SECTIONS,
  HOME_SECTION_LABELS,
  PAGE_SIZES,
  SORTS,
  SORT_LABELS,
  parseSections,
  storeSettingsFormSchema,
  toLogo,
  type HomeSection,
} from "@/lib/storefront-settings"
import {
  IMAGE_STYLES,
  LOGO_SIZES,
  LOGO_SIZE_LABELS,
  LOGO_STYLES,
  LOGO_STYLE_INFO,
  initialsOf,
  isLogoStyle,
} from "@/lib/logo"

// The form keeps every field required; the API schema allows partial updates.
const formSchema = storeSettingsFormSchema;
type SettingsFormValues = z.infer<typeof formSchema>

interface SettingsFormProps {
  initialData: Store;
};

/** Accessible on/off switch styled with the admin tokens. */
const Switch = ({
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
const Segmented = <T extends string>({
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
const Section = ({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: React.ReactNode;
}) => (
  <section className="grid gap-6 border-t border-border py-8 lg:grid-cols-[18rem_1fr]">
    <div>
      <h2 className="text-lg font-bold">{title}</h2>
      <p className="mt-1 text-sm text-muted-foreground">{description}</p>
    </div>
    <div className="space-y-6">{children}</div>
  </section>
)

export const SettingsForm: React.FC<SettingsFormProps> = ({
  initialData
}) => {
  const params = useParams();
  const router = useRouter();
  const { template, w } = useAdminTemplate();
  const sectionLabel = (key: keyof typeof HOME_SECTION_LABELS) =>
    key === "brands" ? `Shop by ${w.group}` : HOME_SECTION_LABELS[key];

  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);

  const form = useForm<SettingsFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: initialData.name,
      displayName: initialData.displayName,
      storefrontUrl: initialData.storefrontUrl,
      logoUrl: initialData.logoUrl,
      faviconUrl: initialData.faviconUrl,
      logoStyle: isLogoStyle(initialData.logoStyle) ? initialData.logoStyle : "box",
      logoMonogram: initialData.logoMonogram,
      logoSize: (LOGO_SIZES as readonly string[]).includes(initialData.logoSize)
        ? (initialData.logoSize as SettingsFormValues["logoSize"])
        : "md",
      logoTrim: initialData.logoTrim,
      logoKnockout: initialData.logoKnockout,
      logoFooter: (["same", "white", "custom"] as const).find((v) => v === initialData.logoFooter) ?? "same",
      logoDarkUrl: initialData.logoDarkUrl,
      heroTitle: initialData.heroTitle,
      heroText: initialData.heroText,
      homeSections: parseSections(initialData.homeSections),
      defaultSort: (SORTS as readonly string[]).includes(initialData.defaultSort)
        ? (initialData.defaultSort as SettingsFormValues["defaultSort"])
        : "featured",
      pageSize: initialData.pageSize,
      showSoldOut: initialData.showSoldOut,
      maxPerOrder: initialData.maxPerOrder,
      announcementEnabled: initialData.announcementEnabled,
      announcementText: initialData.announcementText,
      announcementLink: initialData.announcementLink,
    },
  });

  const onSubmit = async (data: SettingsFormValues) => {
    try {
      setLoading(true);
      await axios.patch(`/api/stores/${params.storeId}`, data);
      router.refresh();
      toast.success("Changes saved");
    } catch (error: any) {
      toast.error(error?.response?.data?.message ?? "Changes weren't saved. Try again.");
    } finally {
      setLoading(false);
    }
  };

  const onDelete = async () => {
    try {
      setLoading(true);
      await axios.delete(`/api/stores/${params.storeId}`);
      router.refresh();
      router.push('/');
      toast.success("Store deleted");
    } catch (error: any) {
      toast.error("Remove all products and categories first, then delete the store.");
    } finally {
      setLoading(false);
      setOpen(false);
    }
  }

  const name = form.watch("name");
  const displayName = form.watch("displayName");
  const logoUrl = form.watch("logoUrl");
  const logoStyle = form.watch("logoStyle");
  const logoFooter = form.watch("logoFooter");
  const faviconUrl = form.watch("faviconUrl");
  const shopName = displayName || name || "E-Shop";
  const usesImage = IMAGE_STYLES.includes(logoStyle);
  const watched = form.watch();
  const previewLogo = toLogo({
    name: watched.name,
    displayName: watched.displayName,
    logoUrl: watched.logoUrl,
    faviconUrl: watched.faviconUrl,
    logoStyle: watched.logoStyle,
    logoMonogram: watched.logoMonogram,
    logoSize: watched.logoSize,
    logoTrim: watched.logoTrim,
    logoKnockout: watched.logoKnockout,
    logoFooter: watched.logoFooter,
    logoDarkUrl: watched.logoDarkUrl,
  });
  const sections = form.watch("homeSections");
  const announcementText = form.watch("announcementText");

  const toggleSection = (key: HomeSection) => {
    const current = form.getValues("homeSections");
    form.setValue(
      "homeSections",
      current.includes(key) ? current.filter((s) => s !== key) : [...current, key],
      { shouldDirty: true }
    );
  };

  const moveSection = (key: HomeSection, direction: -1 | 1) => {
    const current = [...form.getValues("homeSections")];
    const index = current.indexOf(key);
    const target = index + direction;
    if (index < 0 || target < 0 || target >= current.length) return;
    [current[index], current[target]] = [current[target], current[index]];
    form.setValue("homeSections", current, { shouldDirty: true });
  };

  // Enabled sections in their order, then the disabled ones.
  const orderedSections: HomeSection[] = [
    ...sections,
    ...HOME_SECTIONS.filter((s) => !sections.includes(s)),
  ];

  return (
    <>
      <AlertModal
        isOpen={open}
        onClose={() => setOpen(false)}
        onConfirm={onDelete}
        loading={loading}
      />
      <Heading title="Settings" description="Your store's name, branding and what shoppers see." />

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="w-full">
          <Section title="Store" description="The name you see in this admin, and where your shop lives online.">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem className="max-w-md">
                  <FormLabel>Store name</FormLabel>
                  <FormControl>
                    <Input disabled={loading} placeholder="Store name" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="storefrontUrl"
              render={({ field }) => (
                <FormItem className="max-w-md">
                  <FormLabel>Storefront address</FormLabel>
                  <FormControl>
                    <Input disabled={loading} type="url" inputMode="url" placeholder="https://yourshop.co.ke" {...field} />
                  </FormControl>
                  <FormDescription>
                    The web address shoppers use. It appears as &ldquo;View store&rdquo; at the top of this admin.
                    {field.value && /^https:\/\//i.test(field.value) && (
                      <>
                        {" "}
                        <a href={field.value} target="_blank" rel="noopener noreferrer" className="font-medium text-foreground underline underline-offset-4">
                          Open your shop
                        </a>
                      </>
                    )}
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
          </Section>

          <Section
            title="Logo"
            description="How your shop is named and marked in the header, footer and browser tab. The first three styles are drawn from your shop name, so no file is needed."
          >
            <FormField
              control={form.control}
              name="displayName"
              render={({ field }) => (
                <FormItem className="max-w-md">
                  <FormLabel>Shop name</FormLabel>
                  <FormControl>
                    <Input disabled={loading} placeholder={name || "E-Shop"} {...field} />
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
                  <div role="radiogroup" aria-labelledby="logo-style-label" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                    {LOGO_STYLES.map((style) => {
                      const selected = field.value === style;
                      const needsUpload = IMAGE_STYLES.includes(style) && !logoUrl;
                      return (
                        <button
                          key={style}
                          type="button"
                          role="radio"
                          aria-checked={selected}
                          disabled={loading}
                          onClick={() => field.onChange(style)}
                          className={cn(
                            "flex flex-col border text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
                            selected ? "border-foreground ring-2 ring-brand" : "border-border hover:border-foreground"
                          )}
                        >
                          <span className="flex h-20 items-center overflow-hidden bg-[#E6E6E3] px-4">
                            {needsUpload ? (
                              <span className="text-sm text-[#5C5C5A]">Upload a file to use this style</span>
                            ) : (
                              <StoreLogo name={shopName} logo={{ ...previewLogo, style }} tone="light" base={18} className="max-w-full" />
                            )}
                          </span>
                          <span className="border-t border-border p-3">
                            <span className="block text-sm font-bold">{LOGO_STYLE_INFO[style].label}</span>
                            <span className="mt-0.5 block text-xs text-muted-foreground">{LOGO_STYLE_INFO[style].hint}</span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  <FormMessage />
                </FormItem>
              )}
            />

            {logoStyle === "monogram" && (
              <FormField
                control={form.control}
                name="logoMonogram"
                render={({ field }) => (
                  <FormItem className="max-w-[12rem]">
                    <FormLabel>Letters</FormLabel>
                    <FormControl>
                      <Input
                        disabled={loading}
                        maxLength={3}
                        placeholder={initialsOf(shopName)}
                        {...field}
                        onChange={(e) => field.onChange(e.target.value.toUpperCase())}
                      />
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
                      <FormLabel>{logoStyle === "symbol" ? "Symbol" : "Logo file"}</FormLabel>
                      <FormControl>
                        <ImageUpload
                          variant="logo"
                          label={field.value ? "Replace file" : "Upload a file"}
                          value={field.value ? [field.value] : []}
                          disabled={loading}
                          onChange={(url) => field.onChange(url)}
                          onRemove={() => field.onChange("")}
                        />
                      </FormControl>
                      <FormDescription>
                        {logoStyle === "symbol"
                          ? "A square-ish icon or mascot. PNG or SVG with a transparent background works best."
                          : "A wide logo. PNG or SVG with a transparent background works best."}
                      </FormDescription>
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
                          <FormDescription>
                            For a logo on a solid white or black box. Parts of the logo in the same colour become see-through too.
                          </FormDescription>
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
                      <FormLabel>On the black footer</FormLabel>
                      <div>
                        <Segmented
                          value={field.value}
                          onChange={field.onChange}
                          disabled={loading}
                          label="Logo on the black footer"
                          options={[
                            { value: "same", label: "As uploaded" },
                            { value: "white", label: "All white" },
                            { value: "custom", label: "Light version" },
                          ]}
                        />
                      </div>
                      <FormDescription>A dark logo disappears on black. Show it in white, or upload a light version.</FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                {logoFooter === "custom" && (
                  <FormField
                    control={form.control}
                    name="logoDarkUrl"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Light version</FormLabel>
                        <FormControl>
                          <ImageUpload
                            variant="logo"
                            label={field.value ? "Replace file" : "Upload a file"}
                            value={field.value ? [field.value] : []}
                            disabled={loading}
                            onChange={(url) => field.onChange(url)}
                            onRemove={() => field.onChange("")}
                          />
                        </FormControl>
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
                    <Segmented
                      value={field.value}
                      onChange={field.onChange}
                      disabled={loading}
                      label="Logo size"
                      options={LOGO_SIZES.map((v) => ({ value: v, label: LOGO_SIZE_LABELS[v] }))}
                    />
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
                  <FormControl>
                    <ImageUpload
                      variant="logo"
                      label={field.value ? "Replace icon" : "Upload an icon"}
                      value={field.value ? [field.value] : []}
                      disabled={loading}
                      onChange={(url) => field.onChange(url)}
                      onRemove={() => field.onChange("")}
                    />
                  </FormControl>
                  <FormDescription>
                    Optional: a square image, at least 64 × 64 pixels. Without one, the icon is made from your logo, as in the preview.
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div>
              <p className="text-sm font-medium">Preview</p>
              <div className="mt-2 max-w-2xl border border-foreground">
                <div className="flex h-16 items-center gap-6 overflow-hidden bg-[#E6E6E3] px-5 text-black">
                  <StoreLogo name={shopName} logo={previewLogo} tone="light" className="max-w-[60%]" />
                  <span className="text-sm font-semibold text-[#5C5C5A]">Nike</span>
                  <span className="text-sm font-semibold text-[#5C5C5A]">Adidas</span>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-6 overflow-hidden bg-black px-5 py-7">
                  <StoreLogo name={shopName} logo={previewLogo} tone="dark" base={30} className="max-w-full" />
                  <span className="flex items-center gap-2 bg-[#2a2a2a] py-1.5 pl-2 pr-4 text-xs text-white">
                    {faviconUrl || previewLogo.iconUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={faviconUrl || previewLogo.iconUrl} alt="" className="h-4 w-4 object-contain" />
                    ) : (
                      <LogoIcon logo={previewLogo} name={shopName} size={16} />
                    )}
                    <span className="max-w-[8rem] truncate">{shopName}</span>
                  </span>
                </div>
              </div>
            </div>
          </Section>

          <Section title="Home page" description="The opening text and which sections appear, in order.">
            <FormField
              control={form.control}
              name="heroTitle"
              render={({ field }) => (
                <FormItem className="max-w-xl">
                  <FormLabel>Headline</FormLabel>
                  <FormControl>
                    <Input disabled={loading} placeholder={template.home.heroTitle || DEFAULT_HERO_TITLE} {...field} />
                  </FormControl>
                  <FormDescription>Leave empty to use the default shown.</FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="heroText"
              render={({ field }) => (
                <FormItem className="max-w-xl">
                  <FormLabel>Intro text</FormLabel>
                  <FormControl>
                    <textarea
                      disabled={loading}
                      rows={3}
                      placeholder={template.home.heroText || DEFAULT_HERO_TEXT}
                      className="flex w-full border border-input bg-card px-3 py-2 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:opacity-50"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <div>
              <p className="text-sm font-medium">Sections</p>
              <ul className="mt-2 max-w-xl divide-y divide-border border border-border bg-card">
                {orderedSections.map((key) => {
                  const enabled = sections.includes(key);
                  const position = sections.indexOf(key);
                  return (
                    <li key={key} className="flex items-center gap-4 px-4 py-3">
                      <Switch
                        checked={enabled}
                        onChange={() => toggleSection(key)}
                        disabled={loading}
                        label={`Show ${sectionLabel(key)}`}
                      />
                      <span className={cn("flex-1 text-sm font-medium", !enabled && "text-muted-foreground")}>
                        {sectionLabel(key)}
                      </span>
                      {enabled && (
                        <span className="flex gap-1">
                          <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            className="h-8 w-8"
                            disabled={loading || position === 0}
                            onClick={() => moveSection(key, -1)}
                            aria-label={`Move ${sectionLabel(key)} up`}
                          >
                            <ArrowUp className="h-4 w-4" />
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            className="h-8 w-8"
                            disabled={loading || position === sections.length - 1}
                            onClick={() => moveSection(key, 1)}
                            aria-label={`Move ${sectionLabel(key)} down`}
                          >
                            <ArrowDown className="h-4 w-4" />
                          </Button>
                        </span>
                      )}
                    </li>
                  );
                })}
              </ul>
              {sections.length === 0 && (
                <p className="mt-2 text-sm text-muted-foreground">
                  With every section off, the home page shows only the product grid.
                </p>
              )}
            </div>
          </Section>

          <Section title="Catalog" description="How products are ordered and loaded across the shop.">
            <div className="grid max-w-xl gap-6 sm:grid-cols-2">
              <FormField
                control={form.control}
                name="defaultSort"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Default order</FormLabel>
                    <Select
                      disabled={loading}
                      onValueChange={(value) => field.onChange(value as SettingsFormValues["defaultSort"])}
                      value={field.value}
                    >
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {SORTS.map((sort) => (
                          <SelectItem key={sort} value={sort}>{SORT_LABELS[sort]}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormDescription>Shoppers can still change it.</FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="pageSize"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Products per page</FormLabel>
                    <Select
                      disabled={loading}
                      onValueChange={(value) => field.onChange(Number(value))}
                      value={String(field.value)}
                    >
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {PAGE_SIZES.map((size) => (
                          <SelectItem key={size} value={String(size)}>{size}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormDescription>More load with &ldquo;Show more&rdquo;.</FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            <FormField
              control={form.control}
              name="showSoldOut"
              render={({ field }) => (
                <FormItem className="flex max-w-xl items-start gap-4 space-y-0">
                  <FormControl>
                    <Switch checked={field.value} onChange={field.onChange} disabled={loading} label={`Show sold ${w.items}`} />
                  </FormControl>
                  <div>
                    <FormLabel>Show sold {w.items}</FormLabel>
                    <FormDescription>
                      Sold-out products stay listed, marked as sold, after the ones for sale. Useful to show what you stock.
                      Products you hide yourself stay hidden.
                    </FormDescription>
                  </div>
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="maxPerOrder"
              render={({ field }) => (
                <FormItem className="max-w-xs">
                  <FormLabel>Most {w.items} of one {template.sizes.system === "simple" ? "option" : "size"} per order</FormLabel>
                  <Select
                    disabled={loading}
                    value={String(field.value)}
                    onValueChange={(value) => field.onChange(Number(value))}
                  >
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {[1, 2, 3, 4, 5, 10].map((n) => (
                        <SelectItem key={n} value={String(n)}>
                          {n} {n === 1 ? w.item : w.items}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormDescription>Stops one buyer clearing a size during a drop. Applies to each size in the bag.</FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
          </Section>

          <Section title="Announcement" description="A short message across the top of every page.">
            <FormField
              control={form.control}
              name="announcementEnabled"
              render={({ field }) => (
                <FormItem className="flex items-center gap-4 space-y-0">
                  <FormControl>
                    <Switch checked={field.value} onChange={field.onChange} disabled={loading} label="Show announcement" />
                  </FormControl>
                  <FormLabel>Show announcement</FormLabel>
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="announcementText"
              render={({ field }) => (
                <FormItem className="max-w-xl">
                  <FormLabel>Message</FormLabel>
                  <FormControl>
                    <Input
                      disabled={loading}
                      maxLength={120}
                      placeholder="Free delivery in Nairobi this week"
                      {...field}
                    />
                  </FormControl>
                  <FormDescription>{120 - (announcementText?.length ?? 0)} characters left.</FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="announcementLink"
              render={({ field }) => (
                <FormItem className="max-w-xl">
                  <FormLabel>Link (optional)</FormLabel>
                  <FormControl>
                    <Input disabled={loading} placeholder="https://" {...field} />
                  </FormControl>
                  <FormDescription>Where the message leads when tapped.</FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
          </Section>

          <div className="sticky bottom-0 z-10 -mx-4 flex justify-end border-t border-border bg-background/95 px-4 py-4 backdrop-blur sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
            <Button disabled={loading} type="submit">
              {loading ? "Saving…" : "Save changes"}
            </Button>
          </div>
        </form>
      </Form>

      <section className="grid gap-6 border-t border-border py-8 lg:grid-cols-[18rem_1fr]">
        <div>
          <h2 className="text-lg font-bold">Delete store</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Removes the store for good. Delete its products and categories first.
          </p>
        </div>
        <div>
          <Button disabled={loading} variant="destructive" onClick={() => setOpen(true)}>
            <Trash className="mr-2 h-4 w-4" />
            Delete store
          </Button>
        </div>
      </section>
    </>
  );
};
