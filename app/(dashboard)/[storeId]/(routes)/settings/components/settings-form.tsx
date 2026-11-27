"use client"

import * as z from "zod"
import axios from "axios"
import Image from "next/image"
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
  storeSettingsSchema,
  type HomeSection,
} from "@/lib/storefront-settings"

// The form keeps every field required; the API schema allows partial updates.
const formSchema = storeSettingsSchema.required();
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

  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);

  const form = useForm<SettingsFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: initialData.name,
      displayName: initialData.displayName,
      logoUrl: initialData.logoUrl,
      faviconUrl: initialData.faviconUrl,
      heroTitle: initialData.heroTitle,
      heroText: initialData.heroText,
      homeSections: parseSections(initialData.homeSections),
      defaultSort: (SORTS as readonly string[]).includes(initialData.defaultSort)
        ? (initialData.defaultSort as SettingsFormValues["defaultSort"])
        : "featured",
      pageSize: initialData.pageSize,
      showSoldOut: initialData.showSoldOut,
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
          <Section title="Store" description="The name you see in this admin.">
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
          </Section>

          <Section
            title="Branding"
            description="How your shop appears in the header, footer and browser tab."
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
              name="logoUrl"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Logo</FormLabel>
                  <FormControl>
                    <ImageUpload
                      value={field.value ? [field.value] : []}
                      disabled={loading}
                      onChange={(url) => field.onChange(url)}
                      onRemove={() => field.onChange("")}
                    />
                  </FormControl>
                  <FormDescription>
                    A wide logo on a transparent background works best. Without a logo, the shop name is shown.
                  </FormDescription>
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
                      value={field.value ? [field.value] : []}
                      disabled={loading}
                      onChange={(url) => field.onChange(url)}
                      onRemove={() => field.onChange("")}
                    />
                  </FormControl>
                  <FormDescription>A square image, at least 64 × 64 pixels.</FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
            <div>
              <p className="text-sm font-medium">Header preview</p>
              <div className="mt-2 flex h-16 max-w-xl items-center gap-6 border border-foreground bg-[#E6E6E3] px-5 text-black">
                {logoUrl ? (
                  <span className="relative block h-8 w-40">
                    <Image src={logoUrl} alt="Logo preview" fill sizes="160px" className="object-contain object-left" />
                  </span>
                ) : (
                  <span className="text-xl font-black" style={{ fontVariationSettings: '"wdth" 125' }}>
                    {displayName || name || "E-Shop"}
                  </span>
                )}
                <span className="text-sm text-[#5C5C5A]">Nike</span>
                <span className="text-sm text-[#5C5C5A]">Adidas</span>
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
                    <Input disabled={loading} placeholder={DEFAULT_HERO_TITLE} {...field} />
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
                      placeholder={DEFAULT_HERO_TEXT}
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
                        label={`Show ${HOME_SECTION_LABELS[key]}`}
                      />
                      <span className={cn("flex-1 text-sm font-medium", !enabled && "text-muted-foreground")}>
                        {HOME_SECTION_LABELS[key]}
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
                            aria-label={`Move ${HOME_SECTION_LABELS[key]} up`}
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
                            aria-label={`Move ${HOME_SECTION_LABELS[key]} down`}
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
                    <Switch checked={field.value} onChange={field.onChange} disabled={loading} label="Show sold pairs" />
                  </FormControl>
                  <div>
                    <FormLabel>Show sold pairs</FormLabel>
                    <FormDescription>
                      Sold pairs stay listed, marked as sold, after the pairs for sale. Useful to show what you stock.
                      Products you archive yourself stay hidden.
                    </FormDescription>
                  </div>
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
