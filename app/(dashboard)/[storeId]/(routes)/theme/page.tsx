import { auth } from "@clerk/nextjs";
import { redirect } from "next/navigation";

import prismadb from "@/lib/prismadb";
import { templateFor } from "@/lib/templates";
import { formatKes } from "@/lib/utils";

import { ThemeForm } from "./components/theme-form";

const ThemePage = async ({ params }: { params: { storeId: string } }) => {
  const { userId } = auth();
  if (!userId) redirect("/sign-in");
  const store = await prismadb.store.findFirst({ where: { id: params.storeId, userId } });
  if (!store) redirect("/");

  // Two of the shop's own products make the preview look like the real shop.
  const products = await prismadb.product.findMany({
    where: { storeId: store.id, isArchived: false, images: { some: {} } },
    select: { name: true, price: true, images: { select: { url: true }, take: 1 }, color: { select: { name: true, value: true } } },
    orderBy: [{ isFeatured: "desc" }, { createdAt: "desc" }],
    take: 2,
  });

  return (
    <div className="flex-col">
      <div className="mx-auto max-w-7xl space-y-4 p-4 sm:p-6 lg:p-8">
        <ThemeForm
          store={store}
          template={templateFor(store.template)}
          products={products.map((p) => ({ name: p.name, price: formatKes(Number(p.price)), imageUrl: p.images[0]?.url ?? "", color: p.color }))}
        />
      </div>
    </div>
  );
};

export default ThemePage;
