import { UserButton, auth } from "@clerk/nextjs";
import { redirect } from "next/navigation";

import { AdminHeader } from "@/components/admin-header";
import { ThemeToggle } from "@/components/theme-toggle";
import prismadb from "@/lib/prismadb";

const Navbar = async () => {
  const { userId } = auth();

  if (!userId) {
    redirect('/sign-in');
  }

  const stores = await prismadb.store.findMany({
    where: { userId },
    select: { id: true, name: true, displayName: true, logoUrl: true },
    orderBy: { createdAt: "asc" },
  });

  return (
    <AdminHeader
      stores={stores.map((s) => ({ id: s.id, name: s.displayName || s.name, logoUrl: s.logoUrl }))}
      storeUrl={process.env.NEXT_PUBLIC_STORE_URL || undefined}
      actions={
        <>
          <ThemeToggle />
          <UserButton afterSignOutUrl="/" />
        </>
      }
    />
  );
};

export default Navbar;
