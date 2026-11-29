"use client";

import { useState } from "react";
import axios from "axios";
import { toast } from "react-hot-toast";
import { useParams, useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { Fulfillment } from "@/lib/delivery";

const ACTION: Record<Exclude<Fulfillment, "to_pack">, { title: string; button: string }> = {
  dispatched: { title: "Hand it over for delivery", button: "Mark as dispatched" },
  ready: { title: "Ready for the shopper", button: "Mark as ready to collect" },
  delivered: { title: "Delivered?", button: "Mark as delivered" },
  collected: { title: "Collected?", button: "Mark as collected" },
};

/** One action at a time: the order's next step, with tracking when the courier uses it. */
export const FulfillmentPanel = ({
  orderId,
  paid,
  next,
  courierName,
  asksTracking,
}: {
  orderId: string;
  paid: boolean;
  next: Fulfillment | null;
  courierName: string;
  asksTracking: boolean;
}) => {
  const params = useParams();
  const router = useRouter();
  const [code, setCode] = useState("");
  const [url, setUrl] = useState("");
  const [saving, setSaving] = useState(false);

  if (!paid) return <p className="text-sm text-muted-foreground">Nothing to do until the payment is confirmed.</p>;
  if (!next || next === "to_pack") return <p className="font-semibold">Done. This order is complete.</p>;

  const action = ACTION[next];
  const tracking = next === "dispatched" && asksTracking;

  const submit = async () => {
    try {
      setSaving(true);
      await axios.patch(`/api/${params.storeId}/orders/${orderId}/fulfillment`, {
        status: next,
        ...(tracking ? { trackingCode: code, trackingUrl: url } : {}),
      });
      toast.success("Updated. The shopper sees it on their order page.");
      router.refresh();
    } catch (error: any) {
      toast.error(error?.response?.data?.message ?? "Couldn't update. Try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <p className="text-xs text-muted-foreground">Next step</p>
      <h2 className="wide mt-0.5 text-lg font-black">{next === "dispatched" ? `Hand it to ${courierName}` : action.title}</h2>
      {tracking && (
        <div className="mt-3 space-y-3">
          <label className="block space-y-1.5">
            <span className="text-sm font-medium">Tracking code</span>
            <Input value={code} onChange={(e) => setCode(e.target.value)} placeholder={`From the ${courierName} waybill`} disabled={saving} />
          </label>
          <label className="block space-y-1.5">
            <span className="text-sm font-medium">
              Tracking link <span className="font-normal text-muted-foreground">(optional)</span>
            </span>
            <Input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://" disabled={saving} />
          </label>
        </div>
      )}
      <Button className="mt-4 w-full" onClick={submit} disabled={saving || (tracking && !code.trim() && !url.trim())}>
        {action.button}
      </Button>
      <p className="mt-2 text-xs text-muted-foreground">The shopper sees each step on their order page.</p>
    </div>
  );
};
