"use client";

import * as React from "react";
import Link from "next/link";
import { useParams, usePathname } from "next/navigation";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { ExternalLink, Menu, X } from "lucide-react";

import StoreSwitcher from "@/components/store-switcher";
import StoreLogo, { type StoreLogoData } from "@/components/store-logo";
import { MainNav, PRIMARY_NAV, SETTINGS_NAV, useIsActive, useSetupNav } from "@/components/main-nav";
import { cn } from "@/lib/utils";

export type HeaderStore = { id: string; name: string; logo: StoreLogoData };

interface AdminHeaderProps {
  stores: HeaderStore[];
  storeUrl?: string;
  /** Whether this user may open another shop (see canAddShop). */
  canAddShop: boolean;
  /** Theme toggle and user menu, rendered on the right. */
  actions: React.ReactNode;
}

const StoreMark = ({ store }: { store?: HeaderStore }) =>
  store ? (
    <StoreLogo name={store.name} logo={store.logo} base={15} className="max-w-[14rem]" />
  ) : (
    <span className="wide text-lg font-black tracking-tight">Store</span>
  );

const ViewStoreLink = ({ storeUrl, className }: { storeUrl?: string; className?: string }) =>
  storeUrl ? (
    <a
      href={storeUrl}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(
        "inline-flex items-center gap-1.5 border border-border px-3 py-1.5 text-sm font-medium hover:border-foreground",
        className
      )}
    >
      View store
      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
    </a>
  ) : null;

/** Small screens: a menu button opening a full-height drawer with every section. */
const MobileMenu = ({ storeUrl }: { storeUrl?: string }) => {
  const [open, setOpen] = React.useState(false);
  const pathname = usePathname();
  const { base, isActive } = useIsActive();
  const setupNav = useSetupNav();

  React.useEffect(() => setOpen(false), [pathname]);

  const item = (path: string, label: string) => (
    <Link
      key={path}
      href={`${base}${path}`}
      aria-current={isActive(path) ? "page" : undefined}
      className={cn(
        "flex items-center border-l-[3px] px-4 py-3 text-base",
        isActive(path) ? "border-brand bg-accent font-semibold" : "border-transparent hover:bg-accent"
      )}
    >
      {label}
    </Link>
  );

  return (
    <DialogPrimitive.Root open={open} onOpenChange={setOpen}>
      <DialogPrimitive.Trigger
        aria-label="Open menu"
        className="flex h-9 w-9 items-center justify-center border border-border hover:border-foreground lg:hidden"
      >
        <Menu className="h-4 w-4" />
      </DialogPrimitive.Trigger>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-background/70 backdrop-blur-sm lg:hidden" />
        <DialogPrimitive.Content className="fixed inset-y-0 left-0 z-50 flex w-full max-w-xs flex-col border-r border-border bg-card lg:hidden">
          <div className="flex h-14 items-center justify-between border-b border-border px-4">
            <DialogPrimitive.Title className="text-base font-semibold">Menu</DialogPrimitive.Title>
            <DialogPrimitive.Close aria-label="Close menu" className="flex h-9 w-9 items-center justify-center border border-border">
              <X className="h-4 w-4" />
            </DialogPrimitive.Close>
          </div>
          <nav aria-label="Store sections" className="flex-1 overflow-y-auto py-2">
            {PRIMARY_NAV.map((n) => item(n.path, n.label))}
            <p className="px-4 pb-1 pt-4 text-xs font-medium text-muted-foreground">Catalog setup</p>
            {setupNav.map((n) => item(n.path, n.label))}
            <div className="my-2 border-t border-border" />
            {item(SETTINGS_NAV.path, SETTINGS_NAV.label)}
          </nav>
          {storeUrl && (
            <div className="border-t border-border p-4">
              <ViewStoreLink storeUrl={storeUrl} className="w-full justify-center" />
            </div>
          )}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
};

/**
 * Admin header in the storefront's language: the store's logo (or name set
 * wide) with the store switcher, sections with a box-orange active bar, and
 * View store, theme and account on the right.
 */
export function AdminHeader({ stores, storeUrl, canAddShop, actions }: AdminHeaderProps) {
  const params = useParams();
  const current = stores.find((s) => s.id === params.storeId);

  return (
    <header className="sticky top-0 z-40 border-b border-foreground/80 bg-card">
      <div className="mx-auto flex h-14 max-w-7xl items-center gap-3 px-4 sm:px-6 lg:px-8">
        <MobileMenu storeUrl={storeUrl} />
        <Link href={`/${params.storeId}`} className="flex items-center" aria-label={`${current?.name ?? "Store"} overview`}>
          <StoreMark store={current} />
        </Link>
        {/* Hidden for a vendor with one shop who can't add another yet: nothing to switch to. */}
        {(stores.length > 1 || canAddShop) && (
          <StoreSwitcher items={stores} canAddShop={canAddShop} className="hidden w-[180px] sm:flex" />
        )}
        <MainNav className="ml-4 hidden self-stretch lg:flex" />
        <div className="ml-auto flex items-center gap-2">
          <ViewStoreLink storeUrl={storeUrl} className="hidden md:inline-flex" />
          {actions}
        </div>
      </div>
    </header>
  );
}
