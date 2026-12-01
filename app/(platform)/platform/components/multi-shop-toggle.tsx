"use client";

import { useState } from "react";
import axios from "axios";
import { toast } from "react-hot-toast";
import { useRouter } from "next/navigation";

import { cn } from "@/lib/utils";

/**
 * "Can open more shops" for one shop owner. Off by default: an approved
 * vendor runs one shop until a platform admin switches this on.
 */
export const MultiShopToggle = ({ userId, owner, enabled }: { userId: string; owner: string; enabled: boolean }) => {
  const router = useRouter();
  const [on, setOn] = useState(enabled);
  const [busy, setBusy] = useState(false);

  const toggle = async () => {
    const next = !on;
    try {
      setBusy(true);
      setOn(next);
      await axios.patch(`/api/platform/vendors/${encodeURIComponent(userId)}`, { multiShop: next });
      toast.success(next ? `${owner} can open more shops.` : `${owner} is back to one shop.`);
      router.refresh();
    } catch (error: any) {
      setOn(!next);
      toast.error(error?.response?.data?.message ?? "Couldn't update. Try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={`Let ${owner} open more shops`}
      disabled={busy}
      onClick={toggle}
      className="inline-flex items-center gap-2 text-sm disabled:opacity-60"
    >
      <span
        aria-hidden="true"
        className={cn("relative h-5 w-9 shrink-0 border border-foreground transition-colors", on ? "bg-brand" : "bg-card")}
      >
        <span className={cn("absolute top-0.5 h-3.5 w-3.5 bg-foreground transition-[left]", on ? "left-[1.125rem]" : "left-0.5")} />
      </span>
      Can open more shops
    </button>
  );
};
