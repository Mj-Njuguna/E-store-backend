import prismadb from "@/lib/prismadb";
import { getSetupStats } from "@/lib/setup-stats";

import { SizeColumn } from "./components/columns";
import { SizesClient } from "./components/client";

const SizesPage = async ({ params }: { params: { storeId: string } }) => {
  const [sizes, stats] = await Promise.all([
    prismadb.size.findMany({ where: { storeId: params.storeId } }),
    getSetupStats(params.storeId),
  ]);

  // A size chart reads in EU order.
  const rows: SizeColumn[] = sizes
    .map((item) => {
      const usage = stats.size(item.id);
      return { id: item.id, name: item.name, value: item.value, createdAt: item.createdAt.toISOString(), products: usage.products, pairs: usage.pairs };
    })
    .sort((a, b) => parseFloat(a.value) - parseFloat(b.value) || a.name.localeCompare(b.name));

  return (
    <div className="flex-col">
      <div className="mx-auto max-w-7xl space-y-4 p-4 sm:p-6 lg:p-8">
        <SizesClient data={rows} />
      </div>
    </div>
  );
};

export default SizesPage;
