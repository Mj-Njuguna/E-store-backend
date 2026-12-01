import { UserButton, auth } from "@clerk/nextjs";
import { redirect } from "next/navigation";

import { AdminHeader } from "@/components/admin-header";
import { ThemeToggle } from "@/components/theme-toggle";
import prismadb from "@/lib/prismadb";
import { toLogo } from "@/lib/storefront-settings";
import { allowsMultiShop, canAddShop, isPlatformAdmin } from "@/lib/platform";
import Link from "next/link";

/** Admin header for the store being edited (`storeId`). */
const Navbar = async ({ storeId }: { storeId?: string }) => {
  const { userId } = auth();

  if (!userId) {
    redirect('/sign-in');
  }

  const stores = await prismadb.store.findMany({
    where: { userId },
    select: {
      id: true, name: true, displayName: true, status: true, storefrontUrl: true, logoUrl: true, faviconUrl: true, logoStyle: true, logoMonogram: true,
      logoSize: true, logoTrim: true, logoKnockout: true, logoFooter: true, logoDarkUrl: true,
    },
    orderBy: { createdAt: "asc" },
  });

  const [platformAdmin, multiShop] = await Promise.all([isPlatformAdmin(userId), allowsMultiShop(userId)]);

  // Each store's own address; the env var covers stores that haven't set one yet.
  const current = stores.find((s) => s.id === storeId);
  const storeUrl = current?.storefrontUrl || process.env.NEXT_PUBLIC_STORE_URL || undefined;

  return (
    <AdminHeader
      stores={stores.map((s) => ({ id: s.id, name: s.displayName || s.name, logo: toLogo(s) }))}
      storeUrl={storeUrl}
      canAddShop={canAddShop(stores.map((s) => s.status), platformAdmin, multiShop)}
      actions={
        <>
          {platformAdmin && (
            <Link href="/platform" className="hidden text-sm font-medium text-muted-foreground hover:text-foreground md:inline">
              Platform
            </Link>
          )}
          <ThemeToggle />
          <UserButton afterSignOutUrl="/" />
        </>
      }
    />
  );
};

export default Navbar;
