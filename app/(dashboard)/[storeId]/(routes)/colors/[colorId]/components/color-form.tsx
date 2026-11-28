"use client"

import * as z from "zod"
import axios from "axios"
import { useState } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { toast } from "react-hot-toast"
import { Trash } from "lucide-react"
import { Color } from "@prisma/client"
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
import { Separator } from "@/components/ui/separator"
import { Heading } from "@/components/ui/heading"
import { AlertModal } from "@/components/modals/alert-modal"
import { cn } from "@/lib/utils"

const HEX = /^#[0-9a-fA-F]{6}$/;

const formSchema = z.object({
  name: z.string().trim().min(2, "Give the colour a name shoppers will recognise, like black or cream."),
  value: z.string().regex(HEX, "Use a 6-digit hex colour like #1A1A1A, or pick one."),
});

type ColorFormValues = z.infer<typeof formSchema>

/** Common sneaker colourways: one click sets the name and the swatch. */
const PRESETS: { name: string; value: string }[] = [
  { name: "black", value: "#000000" },
  { name: "white", value: "#FFFFFF" },
  { name: "grey", value: "#8C8C8C" },
  { name: "cream", value: "#F3E9D2" },
  { name: "red", value: "#D2042D" },
  { name: "pink", value: "#F4A6C0" },
  { name: "orange", value: "#FF6A13" },
  { name: "yellow", value: "#F7D117" },
  { name: "green", value: "#1E7B3A" },
  { name: "blue", value: "#1F5FBF" },
  { name: "navy", value: "#1B2A4A" },
  { name: "brown", value: "#6B4226" },
  { name: "tan", value: "#D2B48C" },
];

interface ColorFormProps {
  initialData: Color | null;
};

export const ColorForm: React.FC<ColorFormProps> = ({
  initialData
}) => {
  const params = useParams();
  const router = useRouter();

  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);

  const title = initialData ? 'Edit colour' : 'Add colour';
  const description = initialData ? 'Change the name or swatch shoppers see.' : 'Name a colour and pick its swatch.';
  const toastMessage = initialData ? 'Colour saved.' : 'Colour added.';
  const action = initialData ? 'Save changes' : 'Add colour';

  const form = useForm<ColorFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: initialData
      ? { name: initialData.name, value: initialData.value.toUpperCase() }
      : { name: '', value: '#000000' }
  });

  const value = form.watch("value");
  const name = form.watch("name");
  const validHex = HEX.test(value);

  const onSubmit = async (data: ColorFormValues) => {
    try {
      setLoading(true);
      if (initialData) {
        await axios.patch(`/api/${params.storeId}/colors/${params.colorId}`, data);
      } else {
        await axios.post(`/api/${params.storeId}/colors`, data);
      }
      router.refresh();
      router.push(`/${params.storeId}/colors`);
      toast.success(toastMessage);
    } catch (error: any) {
      const message = error?.response?.data?.message ?? (typeof error?.response?.data === "string" ? error.response.data : null);
      toast.error(message || 'The colour could not be saved. Try again.');
    } finally {
      setLoading(false);
    }
  };

  const onDelete = async () => {
    try {
      setLoading(true);
      await axios.delete(`/api/${params.storeId}/colors/${params.colorId}`);
      router.refresh();
      router.push(`/${params.storeId}/colors`);
      toast.success('Colour deleted.');
    } catch (error: any) {
      toast.error('Remove this colour from all products before deleting it.');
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
            aria-label="Delete colour"
          >
            <Trash className="h-4 w-4" />
          </Button>
        )}
      </div>
      <Separator />
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="w-full space-y-8">
          <div className="grid gap-8 md:grid-cols-[1fr_1fr_auto]">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Name</FormLabel>
                  <FormControl>
                    <Input disabled={loading} placeholder="e.g. metallic pink" {...field} />
                  </FormControl>
                  <p className="text-xs text-muted-foreground">Shown on the store next to the swatch.</p>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="value"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Swatch</FormLabel>
                  <div className="flex items-stretch">
                    <label
                      className="relative h-10 w-12 shrink-0 cursor-pointer border border-r-0 border-input focus-within:ring-2 focus-within:ring-ring"
                      style={{ backgroundColor: validHex ? value : "transparent" }}
                    >
                      <span className="sr-only">Open colour picker</span>
                      <input
                        type="color"
                        disabled={loading}
                        value={validHex ? value.toLowerCase() : "#000000"}
                        onChange={(e) => field.onChange(e.target.value.toUpperCase())}
                        className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                      />
                    </label>
                    <FormControl>
                      <Input
                        disabled={loading}
                        placeholder="#000000"
                        maxLength={7}
                        className="tabular uppercase"
                        name={field.name}
                        ref={field.ref}
                        onBlur={field.onBlur}
                        value={field.value}
                        onChange={(e) => {
                          const raw = e.target.value.trim().replace(/^#*/, "");
                          field.onChange(("#" + raw).toUpperCase());
                        }}
                      />
                    </FormControl>
                  </div>
                  <p className="text-xs text-muted-foreground">Click the square to open the picker, or type a hex code.</p>
                  <FormMessage />
                </FormItem>
              )}
            />
            <div className="flex flex-col items-center gap-2" aria-hidden="true">
              <span className="text-sm font-medium">Preview</span>
              <span
                className="h-16 w-16 rounded-full border border-foreground/20"
                style={{ backgroundColor: validHex ? value : "transparent" }}
              />
              <span className="text-xs capitalize text-muted-foreground">{name || "Unnamed"}</span>
            </div>
          </div>

          <fieldset>
            <legend className="text-sm font-medium">Common colourways</legend>
            <p className="text-xs text-muted-foreground">Sets both the name and the swatch. You can edit either afterwards.</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {PRESETS.map((preset) => {
                const selected = value.toUpperCase() === preset.value && name === preset.name;
                return (
                  <button
                    key={preset.name}
                    type="button"
                    disabled={loading}
                    aria-pressed={selected}
                    onClick={() => {
                      form.setValue("name", preset.name, { shouldValidate: true, shouldDirty: true });
                      form.setValue("value", preset.value, { shouldValidate: true, shouldDirty: true });
                    }}
                    className={cn(
                      "inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm capitalize transition-colors",
                      selected ? "border-foreground bg-foreground text-background" : "border-border hover:border-foreground"
                    )}
                  >
                    <span aria-hidden="true" className="h-4 w-4 rounded-full border border-foreground/20" style={{ backgroundColor: preset.value }} />
                    {preset.name}
                  </button>
                );
              })}
            </div>
          </fieldset>

          <Button disabled={loading} className="ml-auto" type="submit">
            {action}
          </Button>
        </form>
      </Form>
    </>
  );
};
