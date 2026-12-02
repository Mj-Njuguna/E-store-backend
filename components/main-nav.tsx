"use client";

import Link from "next/link";
import { useParams, usePathname } from "next/navigation";
import { ChevronDown } from "lucide-react";

import { useAdminTemplate } from "@/components/admin-template";
import { cn } from "@/lib/utils";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

type NavItem = { path: string; label: string; description?: string };

/** Daily work first; setup that changes rarely is grouped. */
export const PRIMARY_NAV: NavItem[] = [
  { path: "", label: "Overview" },
  { path: "/orders", label: "Orders" },
  { path: "/products", label: "Products" },
];

/** Setup pages, named in the shop's own words ("Brands" for sneakers, "Categories" for clothing). */
export const useSetupNav = (): NavItem[] => {
  const { template, w } = useAdminTemplate();
  const sizes = template.sizes.system === "shoe" ? "Sizes" : `${template.sizes.label}s`;
  return [
    { path: "/categories", label: w.Groups, description: "What shoppers browse by" },
    { path: "/sizes", label: sizes, description: `${sizes} your ${w.items} come in` },
    { path: "/colors", label: "Colours", description: "Colour names and swatches" },
    { path: "/billboards", label: "Billboards", description: `Banner images for ${w.group} pages` },
    { path: "/theme", label: "Theme", description: "Logo, colours, type and corners" },
    { path: "/mpesa", label: "M-Pesa", description: "Where shoppers' payments go" },
    { path: "/delivery", label: "Delivery", description: `How ${w.items} get to shoppers, and what it costs` },
    { path: "/policies", label: "Contact and policies", description: "Footer contact details and Help pages" },
  ];
};

export const SETTINGS_NAV: NavItem = { path: "/settings", label: "Settings" };

/** Overview matches exactly; other sections also match nested pages (e.g. /products/new). */
export const useIsActive = () => {
  const pathname = usePathname();
  const params = useParams();
  const base = `/${params.storeId}`;
  return {
    base,
    isActive: (path: string) =>
      path === "" ? pathname === base : pathname === `${base}${path}` || pathname.startsWith(`${base}${path}/`),
  };
};

const linkClass = (active: boolean) =>
  cn(
    "relative flex h-14 shrink-0 items-center px-3 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
    "after:absolute after:inset-x-3 after:bottom-0 after:h-[3px] after:transition-colors",
    active
      ? "font-semibold text-foreground after:bg-brand"
      : "text-muted-foreground hover:text-foreground after:bg-transparent"
  );

/** Desktop navigation: primary links, a Catalog setup menu, then Settings. */
export function MainNav({ className }: { className?: string }) {
  const { base, isActive } = useIsActive();
  const setupNav = useSetupNav();
  const setupActive = setupNav.some((item) => isActive(item.path));

  return (
    <nav aria-label="Store sections" className={cn("flex items-stretch", className)}>
      {PRIMARY_NAV.map((item) => (
        <Link
          key={item.path}
          href={`${base}${item.path}`}
          aria-current={isActive(item.path) ? "page" : undefined}
          className={linkClass(isActive(item.path))}
        >
          {item.label}
        </Link>
      ))}

      <DropdownMenu>
        <DropdownMenuTrigger className={cn(linkClass(setupActive), "gap-1")}>
          Catalog setup
          <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-64 p-1">
          {setupNav.map((item) => (
            <DropdownMenuItem key={item.path} asChild className="cursor-pointer">
              <Link
                href={`${base}${item.path}`}
                aria-current={isActive(item.path) ? "page" : undefined}
                className={cn(
                  "flex flex-col items-start gap-0.5 border-l-[3px] px-3 py-2",
                  isActive(item.path) ? "border-brand" : "border-transparent"
                )}
              >
                <span className="text-sm font-medium">{item.label}</span>
                <span className="text-xs text-muted-foreground">{item.description}</span>
              </Link>
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>

      <Link
        href={`${base}${SETTINGS_NAV.path}`}
        aria-current={isActive(SETTINGS_NAV.path) ? "page" : undefined}
        className={linkClass(isActive(SETTINGS_NAV.path))}
      >
        {SETTINGS_NAV.label}
      </Link>
    </nav>
  );
}
