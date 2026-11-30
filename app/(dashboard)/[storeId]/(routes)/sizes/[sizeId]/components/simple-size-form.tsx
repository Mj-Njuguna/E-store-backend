"use client";

import { useState } from "react";
import axios from "axios";
import { toast } from "react-hot-toast";
import { useParams, useRouter } from "next/navigation";
import { Trash } from "lucide-react";
import type { Size } from "@prisma/client";

import { AlertModal } from "@/components/modals/alert-modal";
import { Button } from "@/components/ui/button";
import { Heading } from "@/components/ui/heading";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";

/**
 * A size for clothing and general shops: just what's printed on the tag
 * ("M", "32", "One size"). It is both the name and the filter value.
 */
export const SimpleSizeForm = ({
  initialData,
  label,
  presets,
}: {
  initialData: Size | null;
  /** "Size" or "Option". */
  label: string;
  presets: string[];
}) => {
  const params = useParams();
  const router = useRouter();
  const [name, setName] = useState(initialData?.name ?? "");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const noun = label.toLowerCase();

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const value = name.trim();
    if (!value) return setError(`Enter the ${noun}, like ${presets.slice(0, 2).join(" or ") || "M"}.`);
    if (value.length > 20) return setError("Keep it under 20 characters.");
    setError("");
    try {
      setLoading(true);
      const payload = { name: value, value };
      if (initialData) await axios.patch(`/api/${params.storeId}/sizes/${params.sizeId}`, payload);
      else await axios.post(`/api/${params.storeId}/sizes`, payload);
      router.refresh();
      router.push(`/${params.storeId}/sizes`);
      toast.success(initialData ? `${label} saved.` : `${label} added.`);
    } catch {
      toast.error(`The ${noun} could not be saved. Try again.`);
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
      toast.success(`${label} deleted.`);
    } catch {
      toast.error(`Remove this ${noun} from all products before deleting it.`);
    } finally {
      setLoading(false);
      setOpen(false);
    }
  };

  return (
    <>
      <AlertModal isOpen={open} onClose={() => setOpen(false)} onConfirm={onDelete} loading={loading} />
      <div className="flex items-center justify-between">
        <Heading
          title={initialData ? `Edit ${noun}` : `Add ${noun}`}
          description={`Write it as shoppers see it on the tag, like ${presets.slice(0, 3).join(", ") || "M"}.`}
        />
        {initialData && (
          <Button disabled={loading} variant="destructive" size="sm" onClick={() => setOpen(true)} aria-label={`Delete this ${noun}`}>
            <Trash className="h-4 w-4" />
          </Button>
        )}
      </div>
      <Separator />
      <form onSubmit={save} className="max-w-sm space-y-4">
        <label className="block space-y-1.5">
          <span className="text-sm font-medium">{label}</span>
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            disabled={loading}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? "size-error" : undefined}
            className="max-w-[12rem]"
          />
          {error && <span id="size-error" className="block text-sm text-destructive">{error}</span>}
        </label>
        <Button type="submit" disabled={loading}>{initialData ? "Save changes" : `Add ${noun}`}</Button>
      </form>
    </>
  );
};
