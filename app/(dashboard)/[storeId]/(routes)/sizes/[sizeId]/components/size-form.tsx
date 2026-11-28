"use client"

import * as z from "zod"
import axios from "axios"
import { useMemo, useState } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { toast } from "react-hot-toast"
import { Trash } from "lucide-react"
import { Size } from "@prisma/client"
import { useParams, useRouter } from "next/navigation"

import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import {
  Form,
  FormControl,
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
import { Separator } from "@/components/ui/separator"
import { Heading } from "@/components/ui/heading"
import { AlertModal } from "@/components/modals/alert-modal"
import { cn } from "@/lib/utils"
import {
  REGIONS,
  SIZE_CHART,
  findRow,
  parseSizeName,
  regionSize,
  sizeName,
  type SizeRegion,
} from "@/lib/size-chart"

const formSchema = z.object({
  region: z.enum(["uk", "us-mens", "us-womens", "eu"]),
  size: z.string().min(1, "Pick the size printed on the box."),
  value: z
    .string()
    .trim()
    .regex(/^\d{2}(\.\d{1,2})?$/, "Use the EU size as a number, like 40 or 42.5."),
});

type SizeFormValues = z.infer<typeof formSchema>

interface SizeFormProps {
  initialData: Size | null;
};

export const SizeForm: React.FC<SizeFormProps> = ({
  initialData
}) => {
  const params = useParams();
  const router = useRouter();

  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);

  const parsed = initialData ? parseSizeName(initialData.name) : null;

  const title = initialData ? 'Edit size' : 'Add size';
  const description = initialData
    ? 'Change the size printed on the box or its EU equivalent.'
    : 'Pick the size printed on the box. The EU size fills in from the chart.';
  const toastMessage = initialData ? 'Size saved.' : 'Size added.';
  const action = initialData ? 'Save changes' : 'Add size';

  const form = useForm<SizeFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      region: parsed?.region ?? "uk",
      size: parsed?.size ?? "",
      value: initialData?.value ?? "",
    },
  });

  const region = form.watch("region") as SizeRegion;
  const size = form.watch("size");
  const eu = form.watch("value");
  const row = useMemo(() => (size ? findRow(region, size) : undefined), [region, size]);
  const options = useMemo(() => SIZE_CHART.map((r) => regionSize(r, region)), [region]);
  const differsFromChart = row && eu && Number(eu) !== row.eu;

  const pickSize = (next: string) => {
    form.setValue("size", next, { shouldValidate: true, shouldDirty: true });
    const match = findRow(region, next);
    if (match) form.setValue("value", String(match.eu), { shouldValidate: true, shouldDirty: true });
  };

  const pickRegion = (next: SizeRegion) => {
    // Keep the same physical size when switching how it's labelled.
    const current = size ? findRow(region, size) : undefined;
    form.setValue("region", next, { shouldDirty: true });
    form.setValue("size", current ? regionSize(current, next) : "", { shouldValidate: Boolean(current) });
  };

  const onSubmit = async (data: SizeFormValues) => {
    const payload = { name: sizeName(data.region, data.size), value: data.value };
    try {
      setLoading(true);
      if (initialData) {
        await axios.patch(`/api/${params.storeId}/sizes/${params.sizeId}`, payload);
      } else {
        await axios.post(`/api/${params.storeId}/sizes`, payload);
      }
      router.refresh();
      router.push(`/${params.storeId}/sizes`);
      toast.success(toastMessage);
    } catch (error: any) {
      const message = error?.response?.data?.message ?? (typeof error?.response?.data === "string" ? error.response.data : null);
      toast.error(message || 'The size could not be saved. Try again.');
    } finally {
      setLoading(false);
    }
  };

  const onDelete = async () => {
    try {
      setLoading(true);
      await axios.delete(`/api/${params.storeId}/sizes/${params.sizeId}`);
      router.refresh();
      router.push(`/${params.storeId}/sizes`);
      toast.success('Size deleted.');
    } catch (error: any) {
      toast.error('Remove this size from all products before deleting it.');
    } finally {
      setLoading(false);
      setOpen(false);
    }
  }

  return (
    <>
    <AlertModal
      isOpen={open}
      onClose={() => setOpen(false)}
      onConfirm={onDelete}
      loading={loading}
    />
     <div className="flex items-center justify-between">
        <Heading title={title} description={description} />
        {initialData && (
          <Button
            disabled={loading}
            variant="destructive"
            size="sm"
            onClick={() => setOpen(true)}
            aria-label="Delete size"
          >
            <Trash className="h-4 w-4" />
          </Button>
        )}
      </div>
      <Separator />
      {initialData && !parsed && (
        <p className="border-l-4 border-brand bg-card px-4 py-3 text-sm">
          The current name &ldquo;{initialData.name}&rdquo; isn&apos;t in a standard format. Pick the region and size again to tidy it up.
        </p>
      )}
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="w-full space-y-8">
          <div className="grid gap-8 md:grid-cols-3">
            <FormField
              control={form.control}
              name="region"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Size system on the box</FormLabel>
                  <Select disabled={loading} value={field.value} onValueChange={(v) => pickRegion(v as SizeRegion)}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {REGIONS.map((r) => (
                        <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="size"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Size</FormLabel>
                  <Select disabled={loading} value={field.value} onValueChange={pickSize}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Pick a size" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent className="max-h-72">
                      {options.map((option) => (
                        <SelectItem key={option} value={option}>
                          {REGIONS.find((r) => r.value === region)?.label} {option}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="value"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>EU size</FormLabel>
                  <FormControl>
                    <Input disabled={loading} inputMode="decimal" placeholder="e.g. 41" className="tabular" {...field} />
                  </FormControl>
                  <p className="text-xs text-muted-foreground">
                    Shoppers filter by this. Filled from the chart; change it if the brand runs differently.
                  </p>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>

          <section aria-label="Size conversion" className="border border-border bg-card">
            <div className="grid grid-cols-4 border-b border-border text-xs text-muted-foreground">
              {["UK", "US Men's", "US Women's", "EU"].map((label) => (
                <span key={label} className="px-4 py-2">{label}</span>
              ))}
            </div>
            <div className="grid grid-cols-4 text-2xl font-black tabular wide">
              <span className="px-4 py-3">{row ? regionSize(row, "uk") : "—"}</span>
              <span className="px-4 py-3">{row ? regionSize(row, "us-mens") : "—"}</span>
              <span className="px-4 py-3">{row ? regionSize(row, "us-womens") : "—"}</span>
              <span className={cn("px-4 py-3", eu && "bg-brand text-brand-foreground")}>{eu || "—"}</span>
            </div>
            <p className="border-t border-border px-4 py-2 text-xs text-muted-foreground">
              {size
                ? <>Saved as &ldquo;{sizeName(region, size)}&rdquo;.{differsFromChart && <> The chart suggests EU {row?.eu}; you&apos;ve set EU {eu}.</>}</>
                : "Pick a size to see its conversion."}
            </p>
          </section>

          <Button disabled={loading} className="ml-auto" type="submit">
            {action}
          </Button>
        </form>
      </Form>
    </>
  );
};
