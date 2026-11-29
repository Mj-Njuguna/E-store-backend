"use client";

import { useState } from "react";
import axios from "axios";
import { toast } from "react-hot-toast";
import { useParams, useRouter } from "next/navigation";
import { ArrowDown, ArrowUp, Plus, Trash } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { COURIERS, type DeliveryOption, type Destination } from "@/lib/delivery";
import { cn, formatKes } from "@/lib/utils";

const DESTINATIONS: Record<Destination, string> = {
  station: "Pick-up station or town",
  address: "Delivery address",
  none: "Nothing (they collect)",
};

const newId = () => Math.random().toString(36).slice(2, 10);

/** Common starting points; the owner sets the real fee and time. */
const PRESETS: { label: string; make: () => DeliveryOption }[] = [
  { label: "Jumia pick-up station", make: () => ({ id: newId(), label: "Jumia pick-up station", courier: "jumia", fee: 250, eta: "2 to 4 days, anywhere in Kenya", destination: "station", enabled: true }) },
  { label: "Nairobi rider", make: () => ({ id: newId(), label: "Nairobi rider", courier: "rider", fee: 300, eta: "Same or next day", destination: "address", enabled: true }) },
  { label: "Collect in person", make: () => ({ id: newId(), label: "Collect in person", courier: "pickup", fee: 0, eta: "We WhatsApp you when it's ready", destination: "none", enabled: true }) },
];

/**
 * The delivery options shoppers choose from at checkout, in the order shown.
 * Each has a courier (which sets the steps an order goes through), a fee
 * added to the M-Pesa total, a time, and what the shopper must enter.
 */
export const DeliveryForm = ({ initialOptions }: { initialOptions: DeliveryOption[] }) => {
  const params = useParams();
  const router = useRouter();
  const [options, setOptions] = useState<DeliveryOption[]>(initialOptions);
  const [saving, setSaving] = useState(false);

  const update = (i: number, patch: Partial<DeliveryOption>) =>
    setOptions((list) => list.map((o, j) => (j === i ? { ...o, ...patch } : o)));
  const move = (i: number, by: number) =>
    setOptions((list) => {
      const next = [...list];
      const [item] = next.splice(i, 1);
      next.splice(Math.max(0, Math.min(next.length, i + by)), 0, item);
      return next;
    });

  const save = async () => {
    const blank = options.find((o) => o.label.trim().length < 2);
    if (blank) return toast.error("Give every option a name.");
    try {
      setSaving(true);
      await axios.patch(`/api/stores/${params.storeId}/delivery`, { options: options.map((o) => ({ ...o, fee: Number(o.fee) || 0 })) });
      router.refresh();
      toast.success("Saved. Checkout shows it within a minute.");
    } catch (error: any) {
      toast.error(error?.response?.data?.message ?? "Couldn't save. Try again.");
    } finally {
      setSaving(false);
    }
  };

  const enabled = options.filter((o) => o.enabled).length;

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="wide text-2xl font-black sm:text-3xl">Delivery</h1>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
            What shoppers choose at checkout. The fee is added to the M-Pesa total; the courier sets the steps you move each order through.
            {enabled === 0 && " With no options on, checkout has no delivery step."}
          </p>
        </div>
        <Button onClick={save} disabled={saving}>Save changes</Button>
      </div>

      {options.length === 0 && (
        <p className="border border-dashed border-border p-6 text-center text-muted-foreground">No delivery options yet. Start from one below.</p>
      )}

      <ol className="space-y-3">
        {options.map((o, i) => (
          <li key={o.id} className={cn("border border-border p-4", !o.enabled && "opacity-60")}>
            <div className="grid gap-3 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_8rem_minmax(0,1.4fr)]">
              <label className="space-y-1.5">
                <span className="text-sm font-medium">Name shoppers see</span>
                <Input value={o.label} onChange={(e) => update(i, { label: e.target.value })} disabled={saving} />
              </label>
              <div className="space-y-1.5">
                <span className="text-sm font-medium">Courier</span>
                <Select value={o.courier} onValueChange={(v) => update(i, { courier: v, destination: COURIERS[v].destination })} disabled={saving}>
                  <SelectTrigger aria-label="Courier"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {Object.values(COURIERS).map((c) => (
                      <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <label className="space-y-1.5">
                <span className="text-sm font-medium">Fee (KSh)</span>
                <Input type="number" min={0} step={1} inputMode="numeric" value={o.fee} onChange={(e) => update(i, { fee: Number(e.target.value) })} disabled={saving} />
              </label>
              <label className="space-y-1.5">
                <span className="text-sm font-medium">Time</span>
                <Input value={o.eta} placeholder="2 to 4 days" onChange={(e) => update(i, { eta: e.target.value })} disabled={saving} />
              </label>
            </div>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3 text-sm">
                <span className="text-muted-foreground">Shopper enters</span>
                <Select value={o.destination} onValueChange={(v) => update(i, { destination: v as Destination })} disabled={saving}>
                  <SelectTrigger aria-label="What the shopper enters" className="h-9 w-56"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {(Object.keys(DESTINATIONS) as Destination[]).map((d) => (
                      <SelectItem key={d} value={d}>{DESTINATIONS[d]}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={o.enabled} onChange={(e) => update(i, { enabled: e.target.checked })} disabled={saving} className="h-4 w-4" />
                  Shown at checkout
                </label>
                <span className="text-muted-foreground">
                  Shoppers see: {o.label || "…"}, {o.fee ? formatKes(o.fee) : "Free"}
                </span>
              </div>
              <div className="flex gap-1">
                <Button type="button" variant="ghost" size="icon" aria-label="Move up" disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp className="h-4 w-4" /></Button>
                <Button type="button" variant="ghost" size="icon" aria-label="Move down" disabled={i === options.length - 1} onClick={() => move(i, 1)}><ArrowDown className="h-4 w-4" /></Button>
                <Button type="button" variant="ghost" size="icon" aria-label={`Remove ${o.label}`} onClick={() => setOptions((list) => list.filter((_, j) => j !== i))}><Trash className="h-4 w-4" /></Button>
              </div>
            </div>
          </li>
        ))}
      </ol>

      <div className="flex flex-wrap gap-2">
        {PRESETS.map((p) => (
          <Button key={p.label} type="button" variant="outline" onClick={() => setOptions((list) => [...list, p.make()])}>
            <Plus className="mr-2 h-4 w-4" /> {p.label}
          </Button>
        ))}
      </div>
    </div>
  );
};
