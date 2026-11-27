"use client";

import Link from "next/link"
import { useParams, usePathname } from "next/navigation";

import { cn } from "@/lib/utils"

const SECTIONS = [
  { path: "", label: "Overview" },
  { path: "/orders", label: "Orders" },
  { path: "/products", label: "Products" },
  { path: "/categories", label: "Categories" },
  { path: "/billboards", label: "Billboards" },
  { path: "/sizes", label: "Sizes" },
  { path: "/colors", label: "Colors" },
  { path: "/settings", label: "Settings" },
];

export function MainNav({
  className,
  ...props
}: React.HTMLAttributes<HTMLElement>) {
  const pathname = usePathname();
  const params = useParams();
  const base = `/${params.storeId}`;

  return (
    <nav
      aria-label="Store sections"
      className={cn("-mb-px flex items-stretch overflow-x-auto [scrollbar-width:none]", className)}
      {...props}
    >
      {SECTIONS.map((section) => {
        const href = `${base}${section.path}`;
        // Overview matches exactly; other sections also match their nested pages (e.g. /products/new).
        const active = section.path === ""
          ? pathname === base
          : pathname === href || pathname.startsWith(`${href}/`);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex shrink-0 items-center border-b-2 px-3 py-3 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
              active
                ? "border-brand font-medium text-foreground"
                : "border-transparent text-muted-foreground hover:text-foreground"
            )}
          >
            {section.label}
          </Link>
        );
      })}
    </nav>
  )
};
