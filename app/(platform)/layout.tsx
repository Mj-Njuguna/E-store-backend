import Link from "next/link";
import { UserButton } from "@clerk/nextjs";

import { ThemeToggle } from "@/components/theme-toggle";

/**
 * The platform's own tab icon (four shops, one in the accent), fixed, so a
 * platform tab is never mistaken for a shop's admin, which shows that shop's icon.
 */
export const metadata = {
  icons: {
    icon: [
      { url: "/platform-icon.svg", type: "image/svg+xml" },
      { url: "/platform-icon-32.png", sizes: "32x32", type: "image/png" },
    ],
    apple: "/platform-icon-180.png",
  },
};

/** Platform pages: their own simple header, outside any one shop. */
export default function PlatformLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <header className="border-b border-border">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-6">
            <Link href="/platform" className="wide text-lg font-black">Platform</Link>
            <Link href="/" className="text-sm text-muted-foreground hover:text-foreground">Your shop admin</Link>
          </div>
          <div className="flex items-center gap-3">
            <ThemeToggle />
            <UserButton afterSignOutUrl="/" />
          </div>
        </div>
      </header>
      {children}
    </>
  );
}
