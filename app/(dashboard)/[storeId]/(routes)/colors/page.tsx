import prismadb from "@/lib/prismadb";
import { getSetupStats } from "@/lib/setup-stats";

import { ColorColumn } from "./components/columns";
import { ColorsClient } from "./components/client";

const ColorsPage = async ({ params }: { params: { storeId: string } }) => {
  const [colors, stats] = await Promise.all([
    prismadb.color.findMany({ where: { storeId: params.storeId }, orderBy: { name: "asc" } }),
    getSetupStats(params.storeId),
  ]);

  const rows: ColorColumn[] = colors.map((item) => ({
    id: item.id,
    name: item.name,
    value: item.value,
    createdAt: item.createdAt.toISOString(),
    products: stats.color(item.id).products,
  }));

  return (
    <div className="flex-col">
      <div className="mx-auto max-w-7xl space-y-4 p-4 sm:p-6 lg:p-8">
        <ColorsClient data={rows} />
      </div>
    </div>
  );
};

export default ColorsPage;
