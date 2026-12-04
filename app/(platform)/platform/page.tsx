import Link from "next/link";
import { auth, clerkClient } from "@clerk/nextjs";
import { notFound, redirect } from "next/navigation";

import prismadb from "@/lib/prismadb";
import { isPlatformAdmin } from "@/lib/platform";
import { cn } from "@/lib/utils";

import { DeleteShop } from "./components/delete-shop";
import { MultiShopToggle } from "./components/multi-shop-toggle";
import { ShopActions } from "./components/shop-actions";

export const dynamic = "force-dynamic";

type Tab = "waiting" | "draft" | "live" | "suspended";
const TABS: { key: Tab; label: string }[] = [
  { key: "waiting", label: "Waiting for approval" },
  { key: "draft", label: "Not submitted" },
  { key: "live", label: "Live" },
  { key: "suspended", label: "Suspended" },
];

const when = (d: Date | null) => (d ? new Intl.DateTimeFormat("en-KE", { day: "numeric", month: "short", year: "numeric" }).format(d) : "");

/** Platform admins: every shop on the platform, grouped by status, with approve / suspend / reinstate, and delete for suspended shops. */
const PlatformPage = async ({ searchParams }: { searchParams: { tab?: string } }) => {
  const { userId } = auth();
  if (!userId) redirect("/sign-in");
  if (!(await isPlatformAdmin(userId))) notFound();

  const stores = await prismadb.store.findMany({
    include: { _count: { select: { products: true, categories: true, orders: true } } },
    orderBy: [{ appliedAt: "asc" }, { createdAt: "desc" }],
  });
  // Shop owners: who they are (from Clerk) and whether they may open more shops.
  const ownerIds = Array.from(new Set(stores.map((s) => s.userId)));
  const [vendors, users] = await Promise.all([
    prismadb.vendor.findMany({ where: { userId: { in: ownerIds } } }),
    clerkClient.users.getUserList({ userId: ownerIds, limit: 200 }).catch(() => []),
  ]);
  const multiShop = new Set(vendors.filter((v) => v.multiShop).map((v) => v.userId));
  const shopCount = (userId: string) => stores.filter((s) => s.userId === userId).length;
  const ownerOf = (userId: string) => {
    const u = users.find((x) => x.id === userId);
    const email = u?.emailAddresses.find((e) => e.id === u.primaryEmailAddressId)?.emailAddress ?? u?.emailAddresses[0]?.emailAddress ?? "";
    const name = [u?.firstName, u?.lastName].filter(Boolean).join(" ");
    return { label: name || email || "Unknown user", email: name ? email : "" };
  };

  const group = (s: (typeof stores)[number]): Tab =>
    s.status === "live" ? "live" : s.status === "suspended" ? "suspended" : s.appliedAt ? "waiting" : "draft";
  const tab = (TABS.some((t) => t.key === searchParams.tab) ? searchParams.tab : "waiting") as Tab;
  const shown = stores.filter((s) => group(s) === tab);
  const count = (key: Tab) => stores.filter((s) => group(s) === key).length;
  const platformDomain = process.env.NEXT_PUBLIC_PLATFORM_DOMAIN ?? "";
  // Before the platform has a domain, shops are previewed on the main storefront with ?store=.
  const storefront = process.env.NEXT_PUBLIC_STORE_URL || stores.find((x) => x.storefrontUrl)?.storefrontUrl || "";

  return (
    <div className="mx-auto max-w-7xl space-y-5 p-4 sm:p-6 lg:p-8">
      <div>
        <h1 className="wide text-2xl font-black sm:text-3xl">Platform</h1>
        <p className="mt-1 text-sm text-muted-foreground">Every shop on the platform. Approve new shops to make them visible to shoppers.</p>
      </div>
      <nav aria-label="Shops by status" className="flex flex-wrap border border-border">
        {TABS.map((t) => (
          <Link
            key={t.key}
            href={`/platform?tab=${t.key}`}
            aria-current={t.key === tab ? "page" : undefined}
            className={cn("flex items-center gap-2 border-r border-border px-3 py-2 text-sm last:border-r-0", t.key === tab ? "bg-primary font-medium text-primary-foreground" : "text-muted-foreground hover:text-foreground")}
          >
            {t.label}
            <span className="tabular text-xs opacity-80">{count(t.key)}</span>
          </Link>
        ))}
      </nav>

      {shown.length === 0 ? (
        <p className="border border-dashed border-border p-8 text-center text-muted-foreground">No shops here.</p>
      ) : (
        <ul className="space-y-3">
          {shown.map((s) => {
            const name = s.displayName || s.name;
            const preview = platformDomain && s.slug ? `https://${s.slug}.${platformDomain}` : storefront && s.slug ? `${storefront}/?store=${s.slug}` : "";
            return (
              <li key={s.id} className="grid gap-4 border border-border p-4 md:grid-cols-[minmax(0,1fr)_auto]">
                <div className="min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-baseline gap-x-3">
                    <h2 className="wide text-lg font-black">{name}</h2>
                    <span className="text-sm text-muted-foreground">{s.slug ? `${s.slug}${platformDomain ? `.${platformDomain}` : ""}` : "no address"}</span>
                    {s.customDomain && <span className="text-sm text-muted-foreground">{s.customDomain}</span>}
                  </div>
                  {s.about && <p className="text-sm">{s.about}</p>}
                  <p className="text-sm text-muted-foreground">
                    {s._count.products} products, {s._count.categories} brands, {s._count.orders} orders
                    {s.contactWhatsapp && <>, WhatsApp {s.contactWhatsapp}</>}
                    {s.contactLocation && <>, {s.contactLocation}</>}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Created {when(s.createdAt)}
                    {s.appliedAt && <>, submitted {when(s.appliedAt)}</>}
                    {s.reviewedAt && <>, reviewed {when(s.reviewedAt)}</>}
                  </p>
                  {s.reviewNote && <p className="text-sm">Note: {s.reviewNote}</p>}
                  {(() => {
                    const owner = ownerOf(s.userId);
                    const shops = shopCount(s.userId);
                    return (
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-border pt-2 text-sm">
                        <span>
                          Owner: <span className="font-medium">{owner.label}</span>
                          {owner.email && <span className="text-muted-foreground"> ({owner.email})</span>}
                          <span className="text-muted-foreground">, {shops} {shops === 1 ? "shop" : "shops"}</span>
                        </span>
                        <MultiShopToggle userId={s.userId} owner={owner.label} enabled={multiShop.has(s.userId)} />
                      </div>
                    );
                  })()}
                </div>
                <div className="flex flex-col items-start gap-2 md:items-end">
                  <div className="flex flex-wrap gap-2 md:justify-end">
                    <ShopActions storeId={s.id} status={s.status} name={name} />
                    {s.status === "suspended" && <DeleteShop storeId={s.id} name={name} counts={s._count} />}
                  </div>
                  {preview && s.status === "live" && (
                    <a href={preview} target="_blank" rel="noopener noreferrer" className="text-sm underline underline-offset-4">Open shop</a>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};

export default PlatformPage;
