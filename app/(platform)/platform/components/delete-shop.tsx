"use client";

import { useState } from "react";
import axios from "axios";
import { toast } from "react-hot-toast";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Modal } from "@/components/ui/modal";

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/**
 * Permanently delete a suspended shop. Says what goes with it and asks for
 * the shop's name before the Delete button works; the server checks it too.
 */
export const DeleteShop = ({
  storeId,
  name,
  counts,
}: {
  storeId: string;
  name: string;
  counts: { products: number; categories: number; orders: number };
}) => {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const matches = typed.trim().toLowerCase() === name.trim().toLowerCase();

  const close = () => {
    if (busy) return;
    setOpen(false);
    setTyped("");
  };

  const remove = async () => {
    try {
      setBusy(true);
      await axios.delete(`/api/platform/stores/${storeId}`, { params: { confirm: typed.trim() } });
      toast.success(`${name} was deleted.`);
      setOpen(false);
      router.refresh();
    } catch (error: any) {
      toast.error(error?.response?.data?.message ?? "Couldn't delete. Try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Button size="sm" variant="destructive" onClick={() => setOpen(true)}>
        Delete
      </Button>
      <Modal
        title={`Delete ${name} permanently?`}
        description="This can't be undone. The owner's account stays; they lose this shop."
        isOpen={open}
        onClose={close}
      >
        <div className="space-y-4">
          <div className="text-sm">
            <p>Deleted with it:</p>
            <ul className="mt-1 list-disc space-y-0.5 pl-5 text-muted-foreground">
              <li>
                {plural(counts.orders, "order", "orders")}, with their M-Pesa payment records and receipts
              </li>
              <li>
                {plural(counts.products, "product", "products")} and {plural(counts.categories, "brand", "brands")}, with
                sizes, colours, billboards and shoppers&apos; saved items
              </li>
              <li>Its logo, photos and videos, unless another shop uses them</li>
            </ul>
          </div>
          <div className="space-y-2">
            <Label htmlFor={`confirm-${storeId}`}>
              Type <span className="font-semibold">{name}</span> to confirm
            </Label>
            <Input
              id={`confirm-${storeId}`}
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              autoComplete="off"
              disabled={busy}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" disabled={busy} onClick={close}>
              Cancel
            </Button>
            <Button variant="destructive" disabled={!matches || busy} onClick={remove}>
              {busy ? "Deleting…" : "Delete permanently"}
            </Button>
          </div>
        </div>
      </Modal>
    </>
  );
};
