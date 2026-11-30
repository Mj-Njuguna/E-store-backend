"use client";

import { useState } from "react";
import axios from "axios";
import { toast } from "react-hot-toast";
import { useParams, useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

type Values = {
  type: "paybill" | "till";
  env: "sandbox" | "production";
  shortcode: string;
  till: string;
};

type Field = "shortcode" | "till" | "consumerKey" | "consumerSecret" | "passkey";

const Choice = <T extends string>({
  name,
  value,
  options,
  onChange,
  disabled,
}: {
  name: string;
  value: T;
  options: { value: T; label: string; hint: string }[];
  onChange: (v: T) => void;
  disabled: boolean;
}) => (
  <fieldset className="grid gap-2 sm:grid-cols-2">
    <legend className="mb-1.5 text-sm font-medium">{name}</legend>
    {options.map((o) => (
      <label
        key={o.value}
        className={cn(
          "flex cursor-pointer gap-3 border p-3 text-sm",
          value === o.value ? "border-foreground bg-muted" : "border-border"
        )}
      >
        <input type="radio" name={name} className="peer sr-only" checked={value === o.value} onChange={() => onChange(o.value)} disabled={disabled} />
        <span
          aria-hidden
          className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border border-foreground peer-focus-visible:ring-2 peer-focus-visible:ring-ring peer-focus-visible:ring-offset-2"
        >
          {value === o.value && <span className="h-2 w-2 rounded-full bg-foreground" />}
        </span>
        <span>
          <span className="block font-medium">{o.label}</span>
          <span className="text-muted-foreground">{o.hint}</span>
        </span>
      </label>
    ))}
  </fieldset>
);

/**
 * The shop's own M-Pesa (Daraja) account. Shoppers' money goes straight into
 * it. Keys are checked with Safaricom on save and stored encrypted; they are
 * never shown again, so blank secret fields mean "keep the saved one".
 */
export const MpesaForm = ({
  initial,
  connected,
  usesPlatform,
  verifiedAt,
  available,
}: {
  initial: Values;
  connected: boolean;
  usesPlatform: boolean;
  verifiedAt: string | null;
  available: boolean;
}) => {
  const params = useParams();
  const router = useRouter();
  const [values, setValues] = useState<Values>(initial);
  const [secrets, setSecrets] = useState({ consumerKey: "", consumerSecret: "", passkey: "" });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<{ field?: Field; message: string } | null>(null);

  const set = (patch: Partial<Values>) => setValues((v) => ({ ...v, ...patch }));
  const busy = saving || !available;

  const save = async () => {
    setError(null);
    try {
      setSaving(true);
      await axios.patch(`/api/stores/${params.storeId}/mpesa`, { ...values, ...secrets });
      setSecrets({ consumerKey: "", consumerSecret: "", passkey: "" });
      router.refresh();
      toast.success("M-Pesa connected. Shoppers now pay into this account.");
    } catch (e: any) {
      const data = e?.response?.data;
      setError({ field: data?.field, message: data?.message ?? "Couldn't save. Try again." });
    } finally {
      setSaving(false);
    }
  };

  const disconnect = async () => {
    if (!window.confirm("Disconnect M-Pesa? Shoppers can't pay until you connect it again.")) return;
    try {
      setSaving(true);
      await axios.delete(`/api/stores/${params.storeId}/mpesa`);
      setValues({ ...initial, shortcode: "", till: "" });
      router.refresh();
      toast.success("Disconnected.");
    } catch (e: any) {
      toast.error(e?.response?.data?.message ?? "Couldn't disconnect. Try again.");
    } finally {
      setSaving(false);
    }
  };

  const fieldError = (f: Field) =>
    error?.field === f ? (
      <span id={`${f}-error`} className="text-sm text-destructive">{error.message}</span>
    ) : null;
  const errProps = (f: Field) => (error?.field === f ? { "aria-invalid": true, "aria-describedby": `${f}-error` } : {});
  const secretPlaceholder = connected ? "Saved. Leave blank to keep it" : "";

  const status = connected
    ? { tone: "good", text: `Connected${verifiedAt ? `, keys checked ${new Date(verifiedAt).toLocaleDateString("en-KE", { day: "numeric", month: "short", year: "numeric" })}` : ""}. Payments go to ${initial.type === "till" ? `till ${initial.till}` : `paybill ${initial.shortcode}`}${initial.env === "sandbox" ? " (sandbox: test money only)" : ""}.` }
    : usesPlatform
      ? { tone: "neutral", text: "Using the platform's M-Pesa account. Connect your own to be paid directly." }
      : { tone: "bad", text: "Not connected. Shoppers can't pay until you connect M-Pesa." };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="wide text-2xl font-black sm:text-3xl">M-Pesa</h1>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
            Where shoppers&apos; money goes. Get these from the Safaricom Daraja portal (developer.safaricom.co.ke) under your
            app, after Safaricom links your paybill or till to it.
          </p>
        </div>
        <Button onClick={save} disabled={busy}>{saving ? "Checking with Safaricom…" : connected ? "Save changes" : "Connect M-Pesa"}</Button>
      </div>

      <p
        role="status"
        className={cn(
          "border p-3 text-sm",
          status.tone === "good" && "border-status-good-text/40 bg-status-good/10",
          status.tone === "bad" && "border-destructive bg-destructive/10",
          status.tone === "neutral" && "border-border bg-muted"
        )}
      >
        {status.text}
      </p>

      {!available && (
        <p className="border border-destructive bg-destructive/10 p-3 text-sm">
          M-Pesa can&apos;t be connected on this server yet (its encryption key isn&apos;t set). Contact the platform.
        </p>
      )}

      <form
        className="max-w-3xl space-y-6"
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        <Choice
          name="Account type"
          value={values.type}
          onChange={(type) => set({ type })}
          disabled={busy}
          options={[
            { value: "paybill", label: "Paybill", hint: "Shoppers pay to your business number" },
            { value: "till", label: "Till (Buy Goods)", hint: "Shoppers pay to your till number" },
          ]}
        />

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block space-y-1.5">
            <span className="text-sm font-medium">{values.type === "till" ? "Store number (head office)" : "Paybill number"}</span>
            <Input inputMode="numeric" value={values.shortcode} onChange={(e) => set({ shortcode: e.target.value })} disabled={busy} {...errProps("shortcode")} />
            <span className="block text-xs text-muted-foreground">
              {values.type === "till" ? "The business short code Daraja gave for your till, not the till itself." : "The Business Short Code in Daraja."}
            </span>
            {fieldError("shortcode")}
          </label>
          {values.type === "till" && (
            <label className="block space-y-1.5">
              <span className="text-sm font-medium">Till number</span>
              <Input inputMode="numeric" value={values.till} onChange={(e) => set({ till: e.target.value })} disabled={busy} {...errProps("till")} />
              <span className="block text-xs text-muted-foreground">The number shoppers pay to.</span>
              {fieldError("till")}
            </label>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block space-y-1.5">
            <span className="text-sm font-medium">Consumer key</span>
            <Input autoComplete="off" spellCheck={false} placeholder={secretPlaceholder} value={secrets.consumerKey} onChange={(e) => setSecrets((s) => ({ ...s, consumerKey: e.target.value }))} disabled={busy} {...errProps("consumerKey")} />
            {fieldError("consumerKey")}
          </label>
          <label className="block space-y-1.5">
            <span className="text-sm font-medium">Consumer secret</span>
            <Input type="password" autoComplete="new-password" placeholder={secretPlaceholder} value={secrets.consumerSecret} onChange={(e) => setSecrets((s) => ({ ...s, consumerSecret: e.target.value }))} disabled={busy} {...errProps("consumerSecret")} />
            {fieldError("consumerSecret")}
          </label>
          <label className="block space-y-1.5 sm:col-span-2">
            <span className="text-sm font-medium">Passkey (Lipa na M-Pesa Online)</span>
            <Input type="password" autoComplete="new-password" placeholder={secretPlaceholder} value={secrets.passkey} onChange={(e) => setSecrets((s) => ({ ...s, passkey: e.target.value }))} disabled={busy} {...errProps("passkey")} />
            <span className="block text-xs text-muted-foreground">
              Safaricom emails this when they turn on M-Pesa Express. It can only be tested with a real payment, so make a KES 1 test order after connecting.
            </span>
            {fieldError("passkey")}
          </label>
        </div>

        <Choice
          name="Environment"
          value={values.env}
          onChange={(env) => set({ env })}
          disabled={busy}
          options={[
            { value: "production", label: "Live", hint: "Real money, after Safaricom approves your app" },
            { value: "sandbox", label: "Sandbox", hint: "Test keys; no real money moves" },
          ]}
        />

        {error && !error.field && <p role="alert" className="text-sm text-destructive">{error.message}</p>}

        <div className="flex flex-wrap gap-3">
          <Button type="submit" disabled={busy}>{saving ? "Checking with Safaricom…" : connected ? "Save changes" : "Connect M-Pesa"}</Button>
          {connected && (
            <Button type="button" variant="outline" onClick={disconnect} disabled={saving}>Disconnect</Button>
          )}
        </div>
        <p className="text-xs text-muted-foreground">Keys are encrypted when saved and never shown again, not even to you.</p>
      </form>
    </div>
  );
};
