import { UserButton, auth } from "@clerk/nextjs";
import { redirect } from "next/navigation";

import StoreSwitcher from "@/components/store-switcher";
import { MainNav } from "@/components/main-nav";
import { ThemeToggle } from "@/components/theme-toggle";
import prismadb from "@/lib/prismadb";

const Navbar = async () => {
  const { userId } = auth();

  if (!userId) {
    redirect('/sign-in');
  }

  const stores = await prismadb.store.findMany({
    where: {
      userId,
    }
  });

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-card">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-4 px-4 sm:px-6 lg:flex-nowrap lg:px-8">
        <div className="flex h-14 items-center">
          <StoreSwitcher items={stores} />
        </div>
        <div className="ml-auto flex h-14 items-center gap-3 lg:order-last">
          <ThemeToggle />
          <UserButton afterSignOutUrl="/" />
        </div>
        <MainNav className="order-last w-full lg:order-none lg:w-auto lg:flex-1" />
      </div>
    </header>
  );
};

export default Navbar;
