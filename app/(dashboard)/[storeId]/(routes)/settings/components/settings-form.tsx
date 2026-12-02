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
import { AlertModal } from "@/components/modals/alert-modal"
import { Section, Segmented, Switch } from "@/components/settings-controls"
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
  settingsFormSchema,
  type HomeSection,
} from "@/lib/storefront-settings"

// Each section saves only its own fields (the API accepts partial updates).
const formSchema = settingsFormSchema;
type SettingsFormValues = z.infer<typeof formSchema>

interface SettingsFormProps {
  initialData: Store;
};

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
      storefrontUrl: initialData.storefrontUrl,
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

  // Fields per section: each section checks and saves only its own.
  const SECTION_FIELDS = {
    Store: ["name", "storefrontUrl"],
    "Home page": ["heroTitle", "heroText", "homeSections"],
    Catalog: ["defaultSort", "pageSize", "showSoldOut", "maxPerOrder"],
    Announcement: ["announcementEnabled", "announcementText", "announcementLink"],
  } as const satisfies Record<string, readonly (keyof SettingsFormValues)[]>;
  type SectionName = keyof typeof SECTION_FIELDS;
  const [saving, setSaving] = useState<SectionName | null>(null);

  const saveSection = async (section: SectionName) => {
    const fields = SECTION_FIELDS[section];
    if (!(await form.trigger(fields))) return;
    const values = form.getValues();
    const payload = Object.fromEntries(fields.map((f) => [f, values[f]]));
    try {
      setSaving(section);
      await axios.patch(`/api/stores/${params.storeId}`, payload);
      // These fields are now the saved state; other sections keep their unsaved edits.
      fields.forEach((f) => form.resetField(f, { defaultValue: values[f] as never }));
      router.refresh();
      toast.success(`${section} saved`);
    } catch (error: any) {
      toast.error(error?.response?.data?.message ?? `${section} wasn't saved. Try again.`);
    } finally {
      setSaving(null);
    }
  };

  const dirty = form.formState.dirtyFields;
  const SaveButton = ({ section }: { section: SectionName }) => {
    const changed = SECTION_FIELDS[section].some((f) => Boolean(dirty[f as keyof typeof dirty]));
    return (
      <div className="flex items-center gap-3 border-t border-dashed border-border pt-4">
        <Button type="button" disabled={loading || saving !== null || !changed} onClick={() => saveSection(section)}>
          {saving === section ? "Saving…" : `Save ${section.toLowerCase()}`}
        </Button>
        {changed && saving !== section && <span className="text-sm text-muted-foreground">Unsaved changes</span>}
      </div>
    );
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
      <Heading title="Settings" description="Your store's name and address, the home page, the catalog and the announcement. The logo, colours and type are under Theme." />

      <Form {...form}>
        <form onSubmit={(e) => e.preventDefault()} className="w-full">
          <Section title="Store" description="The name you see in this admin, and where your shop lives online." footer={<SaveButton section="Store" />}>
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

          <Section title="Home page" description="The opening text and which sections appear, in order." footer={<SaveButton section="Home page" />}>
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

          <Section title="Catalog" description="How products are ordered and loaded across the shop." footer={<SaveButton section="Catalog" />}>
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

          <Section title="Announcement" description="A short message across the top of every page." footer={<SaveButton section="Announcement" />}>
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
