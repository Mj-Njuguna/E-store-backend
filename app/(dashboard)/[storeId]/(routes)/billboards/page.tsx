import prismadb from "@/lib/prismadb";

import { BillboardColumn } from "./components/columns";
import { BillboardClient } from "./components/client";

const BillboardsPage = async ({ params }: { params: { storeId: string } }) => {
  const billboards = await prismadb.billboard.findMany({
    where: { storeId: params.storeId },
    include: { categories: { select: { name: true }, orderBy: { name: "asc" } } },
    orderBy: { createdAt: "desc" },
  });

  const rows: BillboardColumn[] = billboards.map((item) => ({
    id: item.id,
    label: item.label,
    imageUrl: item.imageUrl,
    hasVideo: Boolean(item.videoUrl),
    usedBy: item.categories.map((c) => c.name),
    createdAt: item.createdAt.toISOString(),
  }));

  return (
    <div className="flex-col">
      <div className="mx-auto max-w-7xl space-y-4 p-4 sm:p-6 lg:p-8">
        <BillboardClient data={rows} />
      </div>
    </div>
  );
};

export default BillboardsPage;
