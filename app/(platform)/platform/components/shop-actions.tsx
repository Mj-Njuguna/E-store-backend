"use client";

import { useState } from "react";
import axios from "axios";
import { toast } from "react-hot-toast";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";

/** Approve, suspend (with a reason the vendor sees) or reinstate one shop. */
export const ShopActions = ({ storeId, status, name }: { storeId: string; status: string; name: string }) => {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  const act = async (action: "approve" | "suspend" | "reinstate") => {
    let note = "";
    if (action === "suspend") {
      note = window.prompt(`Why is ${name} being suspended? The vendor sees this.`)?.trim() ?? "";
      if (!note) return;
    }
    try {
      setBusy(true);
      await axios.patch(`/api/platform/stores/${storeId}`, { action, note });
      toast.success(action === "approve" ? `${name} is live.` : action === "suspend" ? `${name} is suspended.` : `${name} is live again.`);
      router.refresh();
    } catch (error: any) {
      toast.error(error?.response?.data?.message ?? "Couldn't update. Try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-wrap gap-2">
      {status === "pending" && <Button size="sm" disabled={busy} onClick={() => act("approve")}>Approve</Button>}
      {status === "suspended" && <Button size="sm" disabled={busy} onClick={() => act("reinstate")}>Reinstate</Button>}
      {status !== "suspended" && (
        <Button size="sm" variant="outline" disabled={busy} onClick={() => act("suspend")}>Suspend</Button>
      )}
    </div>
  );
};
